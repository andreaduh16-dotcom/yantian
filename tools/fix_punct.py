import re,sys
C='[\u3400-\u9fff\u3000-\u303f\uff00-\uffef\u2026\u2014]'
m={',':'\uff0c',';':'\uff1b',':':'\uff1a','?':'\uff1f','!':'\uff01','(':'\uff08',')':'\uff09'}
rep=lambda x:m[x.group(0)]
for f in sys.argv[1:]:
    s=open(f,encoding='utf-8').read(); s2=s
    for _ in range(3):
        s2=re.sub('(?<=%s)[,;:?!()]'%C, rep, s2)
        s2=re.sub(r'(?<=\]\])[,;:?!](?=%s|\[\[|\\n|")'%C, rep, s2)
        s2=re.sub('[,;:?!(](?=%s)'%C, rep, s2)
    s2=re.sub('(?<=[\u3400-\u9fff])\\.(?=[\u3400-\u9fff])','\u00b7',s2)
    open(f,'w',encoding='utf-8').write(s2); print(f,sum(a!=b for a,b in zip(s,s2)))
