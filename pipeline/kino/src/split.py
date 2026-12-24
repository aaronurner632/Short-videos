# splits "float a = 1, b = a;" into single declarations (ISPC cannot use an earlier declarator in the same statement)
import re,sys
s=open(sys.argv[1]).read(); out=[]; i=0; n=len(s)
ty=re.compile(r'((?:const |static |uniform |varying )*(?:unsigned int|float|int|vec3|bool))\s+(?=[A-Za-z_]\w*\s*(?:=|,))')
prev=';'; depth=0
while i<n:
    c=s[i]
    if s.startswith('//',i):
        j=s.find('\n',i); out.append(s[i:j]); i=j; continue
    if prev in ';{}' and depth==0:
        m=ty.match(s,i)
        if m:
            j=m.end(); d=0; parts=[]; st=j
            while True:
                ch=s[j]
                if ch in '([{': d+=1
                elif ch in ')]}': d-=1
                elif ch==',' and d==0: parts.append(s[st:j].strip()); st=j+1
                elif ch==';' and d==0: parts.append(s[st:j].strip()); break
                j+=1
            out.append(' '.join(f'{m.group(1)} {p};' for p in parts)); i=j+1; prev=';'; continue
    if c=='(' : depth+=1
    if c==')' : depth-=1
    if not c.isspace(): prev=c
    out.append(c); i+=1
open(sys.argv[2],'w').write(''.join(out))
