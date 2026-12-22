# Uso: pip install cryptography; python decifrar.py triaderma-cifrado.json
import sys,json,base64 as b,getpass,hashlib,pathlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
x=json.load(open(sys.argv[1]));k=hashlib.pbkdf2_hmac('sha256',getpass.getpass('Senha: ').encode(),b.b64decode(x['sal']),600000,32)
out=pathlib.Path('dados');out.mkdir(exist_ok=True);regs=[]
for n,i in enumerate(x['itens'],1):
    r=json.loads(AESGCM(k).decrypt(b.b64decode(i['iv']),b.b64decode(i['d']),None))
    (out/f'{n:03}.jpg').write_bytes(b.b64decode(r.pop('foto')));r['arquivo']=f'{n:03}.jpg';regs.append(r)
(out/'registros.json').write_text(json.dumps(regs,ensure_ascii=False,indent=2),encoding='utf-8')
