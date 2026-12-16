"""Extração auditada da edição de abertura. Recusar alterações de layout."""
import hashlib,json,re,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'data'
pdf=Path(sys.argv[1])
sha=hashlib.sha256(pdf.read_bytes()).hexdigest()
if sha!='27941270907274ca7cb07e6ae08da72a1b38065984dfd843b14c9885aff20cde':
    raise ValueError('Revisar edição e limites das seções')
lines=['']+subprocess.check_output(['pdftotext','-layout',str(pdf),'-']).decode().split('\n')
assert 'LÍNGUA PORTUGUESA' in lines[2846] and 'GESTÃO' in lines[3817]
def section(a,b):
    return ' '.join(' '.join(l.strip() for l in lines[a:b] if not re.search(r'Edital PC-AC .*página|^\s*(ESTADO DO ACRE|SECRETARIA DE ESTADO DE ADMINISTRAÇÃO|POLÍCIA CIVIL DO ESTADO DO ACRE)\s*$',l)).split())
roles=[]
for i,(a,b,s,t,pay) in enumerate([(134,161,3775,3828,19505.66),(161,213,2971,3084,6342.07),(213,221,3085,3109,6342.07),(221,312,3110,3132,14629.25),(312,352,3446,3470,14629.25),(352,372,3518,3582,6342.07)]):
    areas={3:[3133,3193,3237,3293,3366,3405,3445],4:[3472,3501,3517]}.get(i,[0,0])
    for x,y in zip(areas,areas[1:]):
        subjects=[]
        def add(name,n,w,body):
            units=re.split(r'(?<=\.) (?=\d{1,2}\.? [A-ZÁÉÍÓÚÂÊÔÇ])',body)
            subjects.append(dict(name=name,n=n,w=w,units=units))
        if i: add('Língua Portuguesa',6,1,section(2847,2862))
        add('Raciocínio Lógico',6 if i else 5,1,section(2863,2874))
        add('Informática',8 if i else 6,1,section(2875,2910))
        add('Realidade do Acre',4,1,section(2912,2924))
        edges=[2930,2936,2943,2961,2967] if i else [3592,3624,3660,3697,3719,3756,3770]
        for j,(u,v) in enumerate(zip(edges,edges[1:])):
            add(section(u,u+1).rstrip(':').capitalize(),([3,3,6,4] if i else [10]*5+[5])[j],1 if i else 2,section(u+1,v))
        add('Conhecimentos específicos',60 if i else 30,2 if i else 1,(section(s,t)+' '+section(x+1,y)).strip())
        roles.append(dict(name=section(a,a+1).split('–')[-1].strip().title()+(' · '+section(x,x+1).split('–')[-1].strip(': ').title() if x else ''),pay=pay,duties=section(a+1,b),subjects=subjects))
(root/'pcac.json').write_text(json.dumps(dict(sha=sha,roles=roles),ensure_ascii=False,indent=1))
