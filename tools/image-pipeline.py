#!/usr/bin/env python3
"""Offline, non-destructive artwork preparation. Never auto-publishes AI candidates."""
import argparse, hashlib, io, json, os, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageOps, ImageCms
ROOT=Path(__file__).resolve().parents[1]
DERIVED=ROOT/'assets/derived'
WORK=ROOT/'.image-work'
MANIFEST=DERIVED/'manifest.json'
CATALOG=ROOT/'bilder-metadaten.json'
def sha(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    return h.hexdigest()
def source(row):
    p=(ROOT/row['path']).resolve()
    if not p.is_relative_to((ROOT/'assets/bilder').resolve()):raise ValueError('Invalid source path')
    return p
def normalized(p):
    with Image.open(p) as raw:
        im=ImageOps.exif_transpose(raw)
        if im.info.get('icc_profile'):
            profile=ImageCms.ImageCmsProfile(io.BytesIO(im.info['icc_profile']))
            im=ImageCms.profileToProfile(im,profile,ImageCms.createProfile('sRGB'),outputMode='RGB')
        else:im=im.convert('RGB')
        return im.copy()
def srgb():return ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
def write_json(p,obj):
    p.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf8',dir=p.parent,delete=False) as f:
        json.dump(obj,f,ensure_ascii=False,indent=2);tmp=Path(f.name)
    os.replace(tmp,p)
def manifest():
    return json.loads(MANIFEST.read_text(encoding='utf8')) if MANIFEST.exists() else {}
def save_variant(row,im,kind,edge,sourcehash,m,review=None):
    im=im.copy();im.thumbnail((edge,edge),Image.Resampling.LANCZOS)
    key=row['path'];entry=m.setdefault(key,{'source_sha256':sourcehash,'variants':[]})
    if entry['source_sha256']!=sourcehash:raise ValueError('Source changed; review derivatives: '+key)
    suffix=review['candidate_sha256'][:10] if review else str(edge)
    name=sourcehash[:20]+'-'+kind+'-'+suffix+'.webp';p=DERIVED/name;p.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.webp',dir=DERIVED,delete=False) as f:tmp=Path(f.name)
    try:
        im.save(tmp,'WEBP',quality=88 if kind=='gallery' else 94,method=6,icc_profile=srgb())
        os.replace(tmp,p)
    finally:tmp.unlink(missing_ok=True)
    v={'kind':kind,'path':p.relative_to(ROOT).as_posix(),'width':im.width,'height':im.height,'sha256':sha(p)}
    if review:v.update(review)
    entry['variants']=[x for x in entry['variants'] if x['path']!=v['path'] and not(kind=='approved-detail' and x['kind']==kind)]+[v]
    return v
def main():
    p=argparse.ArgumentParser()
    p.add_argument('command',choices=['inventory','thumbs','candidate','approve'])
    p.add_argument('--limit',type=int,default=0);p.add_argument('--path')
    p.add_argument('--binary',type=Path);p.add_argument('--models',type=Path)
    p.add_argument('--model',choices=['realesrnet-x4plus','realesrgan-x4plus'],default='realesrnet-x4plus')
    p.add_argument('--tile',type=int,default=128);p.add_argument('--candidate-sha');p.add_argument('--reviewer')
    a=p.parse_args();rows=json.loads(CATALOG.read_text(encoding='utf8'))
    rows=[r for r in rows if not a.path or r['path']==a.path]
    if a.path and len(rows)!=1:raise SystemExit('Exact catalogue path required')
    if a.limit>0:rows=rows[:a.limit]
    if a.command=='candidate' and (not a.binary or not a.models or not a.binary.is_file() or not a.models.is_dir()):raise SystemExit('Supply verified --binary and --models paths')
    if a.command=='approve' and (not a.path or not a.candidate_sha or not a.reviewer):raise SystemExit('Approval requires one --path, --candidate-sha and --reviewer')
    if a.tile<32:raise SystemExit('Tile size must be >=32')
    m=manifest();inventory=[]
    if a.command=='candidate':
        model_files=[a.models/(a.model+'.param'),a.models/(a.model+'.bin')]
        if not all(f.is_file() for f in model_files):raise SystemExit('Missing model files')
        model_hashes={f.name:sha(f) for f in model_files};binary_hash=sha(a.binary)
    for row in rows:
        src=source(row);sourcehash=sha(src);im=normalized(src);ident=sourcehash[:20];folder=WORK/ident
        if a.command=='inventory':
            inventory.append({'path':row['path'],'sha256':sourcehash,'width':im.width,'height':im.height,'bytes':src.stat().st_size})
        elif a.command=='thumbs':
            for edge in sorted({min(max(im.size),n) for n in (320,640,960)}):save_variant(row,im,'gallery',edge,sourcehash,m)
            write_json(MANIFEST,m)
        elif a.command=='candidate':
            folder.mkdir(parents=True,exist_ok=True);inp=folder/'source-srgb.png';out=folder/(a.model+'.png');meta=folder/(a.model+'.json')
            im.save(inp,icc_profile=srgb())
            if out.exists() and meta.exists():
                old=json.loads(meta.read_text(encoding='utf8'))
                if old.get('source_sha256')==sourcehash and old.get('candidate_sha256')==sha(out) and old.get('binary_sha256')==binary_hash and old.get('model_files')==model_hashes and old.get('tile')==a.tile:
                    print('Existing candidate:',out);continue
            with tempfile.TemporaryDirectory(dir=folder) as d:
                tmp=Path(d)/'candidate.png'
                subprocess.run([str(a.binary.resolve()),'-i',str(inp),'-o',str(tmp),'-m',str(a.models.resolve()),'-n',a.model,'-s','4','-t',str(a.tile),'-f','png','-j','1:1:1'],check=True)
                with Image.open(tmp) as candidate:
                    if abs(candidate.width/candidate.height-im.width/im.height)>0.01:raise ValueError('Candidate aspect ratio changed')
                    candidate.load()
                os.replace(tmp,out)
            write_json(meta,{'source_path':row['path'],'source_sha256':sourcehash,'model':a.model,'model_files':model_hashes,'binary_sha256':binary_hash,'tile':a.tile,'candidate_sha256':sha(out),'status':'needs_review'})
            print('Review candidate:',out)
        elif a.command=='approve':
            out=folder/(a.model+'.png');meta=folder/(a.model+'.json');record=json.loads(meta.read_text(encoding='utf8'))
            if record['source_sha256']!=sourcehash or record['candidate_sha256']!=a.candidate_sha or sha(out)!=a.candidate_sha:raise SystemExit('Candidate/source checksum mismatch')
            review={'reviewer':a.reviewer,'model':record['model'],'candidate_sha256':a.candidate_sha,'model_files':record['model_files'],'binary_sha256':record['binary_sha256']}
            with Image.open(out) as candidate:
                final=candidate.convert('RGB');edge=min(2400,max(im.size)*2);v=save_variant(row,final,'approved-detail',edge,sourcehash,m,review)
            record.update({'status':'approved','published_variant':v});write_json(meta,record);write_json(MANIFEST,m)
        print(a.command,row['path'])
    if a.command=='inventory':write_json(WORK/'inventory.json',inventory)
if __name__=='__main__':main()
