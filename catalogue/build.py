"""Typeset a complete German / Italian reading edition from verified table cells."""
from pathlib import Path
import json, math, re, hashlib, os
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / 'docs/downloads'
OUT.mkdir(exist_ok=True)
for name, filename in [('Body','calibri.ttf'), ('Bold','calibrib.ttf'), ('Serif','georgia.ttf'), ('SerifBold','georgiab.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path(os.environ.get('JY_CATALOGUE_FONT_DIR','C:/Windows/Fonts')) / filename)))
pdfmetrics.registerFont(TTFont('CJK', str(Path(os.environ.get('JY_CATALOGUE_FONT_DIR','C:/Windows/Fonts')) / 'msyh.ttc'), subfontIndex=0))
pdfmetrics.registerFontFamily('Body',normal='Body',bold='Bold',italic='Body',boldItalic='Bold')
W,H = landscape(A4)
M=34
NAVY=HexColor('#153968'); INK=HexColor('#1f2935'); GREY=HexColor('#64717e')
PALE=HexColor('#f0f4f8'); HAIR=HexColor('#dce3e9'); ORANGE=HexColor('#cf741b')
SOURCE='https://www.osyltd.co.jp/library/5bfe4addea3cd58b678d9c01/65376d675a8a981b6e502c2f.pdf'

# Source-native keys are normalized below; values are never inferred from model names.
TERMS={
 'stations':('Umformstationen','Stazioni di stampaggio'),
 'cutoff_dia':('Abschnittdurchmesser, max.','Diametro di taglio, max.'),
 'cutoff_len':('Abschnittlänge','Lunghezza dello spezzone'),
 'cutoff_len_max':('Abschnittlänge, max.','Lunghezza dello spezzone, max.'),
 'ko':('Auswerferweg Matrize, max.','Corsa espulsore matrice, max.'),
 'pko':('Auswerferweg Stempel, max.','Corsa espulsore punzone, max.'),
 'quill':('Schneidmatrize, Ø × L','Matrice di taglio, Ø × L'),
 'die_hole':('Matrizenaufnahme, Ø × L','Alloggiamento matrice, Ø × L'),
 'pitch':('Matrizenabstand','Interasse matrici'),
 'punch_hole':('Stempelaufnahme, Ø × L','Alloggiamento punzone, Ø × L'),
 'stroke':('Schlittenhub','Corsa slitta'),
 'power':('Presskraft','Forza di stampaggio'),
 'size':('Produktgröße','Dimensione del prodotto'),
 'size_inch':('Produktgröße, Zoll','Dimensione del prodotto, pollici'),
 'size_mm':('Produktgröße, metrisch','Dimensione del prodotto, metrica'),
 'product_dimensions':('Produktgröße, Ø × L','Dimensione del prodotto, Ø × L'),
 'max_len':('Produktlänge, max.','Lunghezza del prodotto, max.'),
 'min_len':('Produktlänge, min.','Lunghezza del prodotto, min.'),
 'min_len_hex':('Mindestlänge, Sechskant','Lunghezza min., testa esagonale'),
 'min_len_socket':('Mindestlänge, Innensechskant','Lunghezza min., esagono incassato'),
 'prod_wrench':('Steckschlüsseleinsatz, Ø × L','Bussola per chiave, Ø × L'),
 'prod_setscrew':('Gewindestift mit Innensechskant','Grano con esagono incassato'),
 'open_upset':('Zangenöffnung (Transfer)','Apertura pinze (trasferimento)'),
 'open_upset_universal':('Zangenöffnung, Universaltransfer','Apertura pinze, trasferimento universale'),
 'open_upset_rotary':('Zangenöffnung, Wendetransfer','Apertura pinze, trasferimento a ribaltamento'),
 'output':('Ausbringung, max.','Produzione, max.'),
 'motor_hp':('Hauptmotor','Motore principale'),
 'weight':('Maschinengewicht, ca.','Massa della macchina, ca.'),
}
ALIASES={
 'cd':'cutoff_dia','cl':'cutoff_len','q':'quill','pi':'pitch','pun':'punch_hole','rs':'stroke','pw':'power','ml':'max_len','min':'min_len','ou':'open_upset','out':'output','hp':'motor_hp','wt':'weight','minHex':'min_len_hex','minSocket':'min_len_socket',
 'cutoffDiameter':'cutoff_dia','cutoffLength':'cutoff_len','force':'power','product':'size','productLengthMax':'max_len','productLengthHexMin':'min_len_hex','productLengthSocketMin':'min_len_socket','transferOpening':'open_upset','cutoffLengthMax':'cutoff_len_max','productInch':'size_inch','productMetric':'size_mm','socketWrench':'prod_wrench','socketSetScrew':'prod_setscrew','productDiameterLength':'product_dimensions','cutoffDia':'cutoff_dia','cutoffQuill':'quill','mainDie':'die_hole','diePitch':'pitch','punchHole':'punch_hole','ramStroke':'stroke','formingForce':'power','productSize':'product_dimensions','maxOutput':'output','mainMotor':'motor_hp',
 'forging_stations':'stations','forging_station':'stations','cutoff_diameter':'cutoff_dia','cutoff_diameter_max':'cutoff_dia','cutoff_dia_max':'cutoff_dia','cut_off_dia':'cutoff_dia',
 'cutoff_length':'cutoff_len','cut_off_length':'cutoff_len','kickout':'ko','kickout_max':'ko','kickout_length':'ko','kick_out_length_max':'ko','ko_max':'ko',
 'pko_max':'pko','pko_length':'pko','pko_length_max':'pko','cutoff_quill':'quill','die':'die_hole','main_die_hole':'die_hole','dies_pitch':'pitch','die_pitch':'pitch',
 'punch':'punch_hole','ram_stroke':'stroke','forging_power':'power','forging_force':'power','product_size':'size','product_size_inch':'size_inch','product_size_metric':'size_mm',
 'product_max_length':'max_len','product_length_max':'max_len','product_min_length':'min_len','product_length_min':'min_len','product_min_hex':'min_len_hex','product_min_socket':'min_len_socket',
 'product_min_length_hex':'min_len_hex','product_min_length_socket':'min_len_socket','product_wrench':'prod_wrench','product_setscrew':'prod_setscrew',
 'open_upset_dia':'open_upset','transfer_opening':'open_upset','max_output':'output','motor':'motor_hp','main_motor':'motor_hp','approx_weight':'weight','approx_wt':'weight',
}
L={
 'de':{
  'title':'Mehrstufenpressen', 'subtitle':'Technische Daten zur Kaltumformung', 'edition':'Deutsche Lesefassung',
  'coverline':'Schrauben · Muttern · Formteile', 'catalog':'Spezifikationskatalog 2023/04', 'contents':'Baureihen im Überblick',
  'guide':'Tabellen richtig lesen', 'parameter':'Technische Daten', 'unit':'Einheit', 'original':'Originalseite', 'revision':'Tabellenrevision',
  'part':'Teil', 'of':'von', 'models':'Modelle', 'pages':'Seiten', 'source':'Quelle',
  'families':{'JBF':'Schraubenpressen','JNF':'Mutternpressen','JNFL':'Mutternpressen · Langhub','JNFR':'Mutternpressen','JNFRL':'Mutternpressen · Langhub','JNFP':'Mutternpressen','JNFPL':'Mutternpressen · Langhub','JBP':'Formteilpressen · Langhub','JNP':'Formteilpressen · Kurzhub','JPF':'Formteilpressen · Kurzhub'},
  'station':'Matrizen / Stempel', 'notes':[
   ('Maßsystem', 'Alle Längen und Durchmesser in mm, soweit nicht anders bezeichnet. Ø × L bedeutet Durchmesser × Länge. Zollgrößen und metrische Produktgrößen werden wie im Original nebeneinander geführt; sie sind keine umgerechneten Gleichmaße.'),
   ('Auswerfer und Wendetransfer', 'KO bezeichnet den matrizenseitigen, PKO den stempelseitigen Auswerferweg. Ein Klammerwert beim KO ist die maximal zulässige Produktlänge für den Wendetransfer, kein zweiter Auswerferweg.'),
   ('Werkzeugaufnahme und Zangen', 'Matrizen- und Stempelaufnahme bezeichnen die im Original mit MAIN DIE HOLE und PUNCH HOLE angegebenen Einbaumaße. OPEN UPSET DIA wird anhand der Greiferskizze als Zangenöffnung (Transfer) wiedergegeben. JS/IS bleiben als Ausführungskennzeichen erhalten.'),
   ('Leistung und Gewicht', 'Presskräfte stehen in t (Tonnenkraft), Motorleistungen in der Originaleinheit hp. Die maximale Ausbringung wird in Stück/min angegeben. Sie hängt von Produkt, Werkstoff und Zugfestigkeit des Drahts ab. Gewichte sind Näherungswerte.'),
   ('Datenstand', 'Grundlage ist die Katalogausgabe 2023.04 V001. Einzelne Tabellen tragen ältere Revisionsstände; die jeweilige Kennung steht an jeder Tabelle. Zahlen, Striche und offene Zellen des Originals sind erhalten. Breite Tabellen wurden für bessere Lesbarkeit auf mehrere Seiten verteilt.'),
   ('Zeichen und Änderungen', 'Ein Strich entspricht einem Strich im Original; eine leere Zelle bleibt leer. Daraus wird keine technische Eignung oder Nichteignung abgeleitet. Der Hersteller behält Änderungen von Konstruktion und Spezifikationen ohne Vorankündigung vor.'),
  ],
  'footer_note':'Ausbringung abhängig von Teil, Werkstoff und Drahtzugfestigkeit. KO in Klammern: Produktlänge bei Wendetransfer.',
  'imprint':'Herkunft dieser Ausgabe & Hersteller', 'retypeset':'Deutsche Fachbegriffe und neuer Tabellensatz für jernyao.de. Technische Werte nach dem Herstellerkatalog; redaktioneller Stand 06.12.2026.',
 },
 'it':{
  'title':'Stampatrici multistazione', 'subtitle':'Dati tecnici per lo stampaggio a freddo', 'edition':'Edizione italiana',
  'coverline':'Viti e bulloni · Dadi · Particolari speciali', 'catalog':'Catalogo tecnico 2023/04', 'contents':'Panoramica delle serie',
  'guide':'Guida alla lettura delle tabelle', 'parameter':'Dati tecnici', 'unit':'Unità', 'original':'Pagina originale', 'revision':'Revisione della tabella',
  'part':'Parte', 'of':'di', 'models':'Modelli', 'pages':'Pagine', 'source':'Fonte',
  'families':{'JBF':'Stampatrici per viti e bulloni','JNF':'Stampatrici per dadi','JNFL':'Stampatrici per dadi · Corsa lunga','JNFR':'Stampatrici per dadi','JNFRL':'Stampatrici per dadi · Corsa lunga','JNFP':'Stampatrici per dadi','JNFPL':'Stampatrici per dadi · Corsa lunga','JBP':'Stampatrici per particolari speciali · Corsa lunga','JNP':'Stampatrici per particolari speciali · Corsa corta','JPF':'Stampatrici per particolari speciali · Corsa corta'},
  'station':'matrici / punzoni', 'notes':[
   ('Dimensioni e unità', 'Lunghezze e diametri sono espressi in mm, salvo diversa indicazione. Ø × L indica diametro × lunghezza. Le dimensioni in pollici e quelle metriche sono riportate affiancate come nell’originale: non sono conversioni dimensionali esatte.'),
   ('Espulsori e trasferimento a ribaltamento', 'KO indica la corsa dell’espulsore lato matrice; PKO quella lato punzone. Il valore tra parentesi accanto al KO è la lunghezza massima del prodotto ammessa per il trasferimento a ribaltamento, non una seconda corsa dell’espulsore.'),
   ('Alloggiamenti e pinze', 'Gli alloggiamenti di matrici e punzoni corrispondono alle dimensioni MAIN DIE HOLE e PUNCH HOLE dell’originale. OPEN UPSET DIA è reso come apertura delle pinze, in base al disegno del trasferimento. JS/IS restano come sigle delle esecuzioni.'),
   ('Forza, potenza e massa', 'La forza è espressa in t (tonnellate-forza), la potenza del motore nell’unità originale hp. La produzione massima è espressa in pezzi/min e dipende dal prodotto, dal materiale e dalla resistenza a trazione del filo. Le masse sono indicative.'),
   ('Edizione dei dati', 'La fonte è il catalogo 2023.04 V001. Alcune tabelle riportano revisioni precedenti; la sigla di ciascuna revisione è indicata accanto alla tabella. Numeri, trattini e celle vuote dell’originale sono conservati. Le tabelle ampie sono suddivise su più pagine per facilitarne la lettura.'),
   ('Segni e modifiche', 'Un trattino corrisponde a un trattino nell’originale; le celle vuote restano vuote. Questi segni non attestano né escludono l’idoneità tecnica. Il costruttore si riserva di modificare progetti e specifiche senza preavviso.'),
  ],
  'footer_note':'Produzione legata a pezzo, materiale e resistenza del filo. KO tra parentesi: lunghezza del pezzo per il ribaltamento.',
  'imprint':'Origine di questa edizione & costruttore', 'retypeset':'Terminologia italiana e nuova impaginazione per jernyao.de. Valori tecnici tratti dal catalogo del costruttore; redazione del 06.12.2026.',
 }
}

def text(c,s,x,y,font='Body',size=10,color=INK,align='left'):
    c.setFillColor(color); c.setFont(font,size)
    getattr(c, {'left':'drawString','right':'drawRightString','center':'drawCentredString'}[align])(x,y,str(s))

def para(c,s,x,y,w,size=10,color=INK,font='Body',leading=None):
    p=Paragraph(escape(str(s)).replace('\n','<br/>'),ParagraphStyle('p',fontName=font,fontSize=size,leading=leading or size*1.3,textColor=color))
    _,h=p.wrap(w,H)
    p.drawOn(c,x,y-h)
    return h

def footer(c,lang,page,extra=''):
    c.setStrokeColor(HAIR); c.setLineWidth(.5); c.line(M,30,W-M,30)
    text(c,'JERN YAO  /  '+L[lang]['catalog'],M,17,size=8,color=GREY)
    text(c,extra,W/2,17,size=8,color=GREY,align='center')
    text(c,f'{page:02}',W-M,17,font='Bold',size=9,color=NAVY,align='right')

def header(c,lang,tag):
    text(c,'JERN YAO',M,H-30,font='Bold',size=11,color=NAVY)
    text(c,tag,W-M,H-30,size=8,color=GREY,align='right')
    c.setStrokeColor(HAIR); c.line(M,H-39,W-M,H-39)

def chunks(n):
    count=math.ceil(n/7); step=math.ceil(n/count)
    return [list(range(i,min(i+step,n))) for i in range(0,n,step)]

def modeltitle(t,lang,indices=None):
    fam=t.get('seriesHeading',t['family'])
    station_row=next(r for r in t['rows'] if normkey(r)=='stations')
    values=station_row['values'] if indices is None else [station_row['values'][i] for i in indices]
    stations=sorted(set(str(v) for v in values))
    title=L[lang]['families'].get(fam,fam)
    if len(stations)==1:
        st=stations[0]
        title+=f' · {st} Matrizen / {st} Stempel' if lang=='de' else f' · {st} matrici / {st} punzoni'
    else:
        title+=' · '+(' / '.join(stations))+(' Umformstationen' if lang=='de' else ' stazioni di stampaggio')
    return title

def normkey(r):
    return ALIASES.get(r['key'],r['key'])

def pretty(v):
    if v is None: return ''
    s=str(v).replace('~',' - ').replace('～',' - ').replace('–',' - ').replace('—','-')
    s=re.sub(r'(?<=\d)x(?=\d)',' × ',s)
    s=re.sub(r'(?<=\d)\.(?=\d)',',',s)
    s=s.replace('Φ','Ø').replace('φ','Ø')
    s=re.sub(r'(\d)&(\d/\d)',r'\1 \2',s)
    return s

def rowlabel(r,lang):
    k=normkey(r)
    if k not in TERMS:
        if lang=='it': raise ValueError('Missing Italian term: '+r['key']+' / '+r['label'])
        return r['label']
    return TERMS[k][lang=='it']

def tablepage(c,t,indices,part,nparts,lang,page):
    d=L[lang]; header(c,lang,d['edition']+' · 2023.04 V001')
    family=t.get('seriesHeading',t['family'])
    text(c,family,M,H-73,font='SerifBold',size=28,color=NAVY)
    titlex=M+pdfmetrics.stringWidth(family,'SerifBold',28)+24
    title=modeltitle(t,lang,indices)
    fontsize=min(13,(W-M-titlex)/max(1,pdfmetrics.stringWidth(title,'Body',1)))
    text(c,title,titlex,H-70,size=fontsize,color=NAVY)
    text(c,f"{d['original']} {t['printedPage']}  ·  {d['revision']} {t['revision']}",M,H-94,size=8.5,color=GREY)
    if nparts>1: text(c,f"{d['part']} {part}/{nparts}",W-M,H-94,size=8.5,color=GREY,align='right')
    top=H-111; labelw=188; unitw=35; cellw=(W-2*M-labelw-unitw)/len(indices)
    c.setFillColor(NAVY); c.rect(M,top-34,W-2*M,34,fill=1,stroke=0)
    text(c,d['parameter'],M+9,top-21,'Bold',10,white)
    text(c,d['unit'],M+labelw+unitw/2,top-21,'Body',8,white,'center')
    for j,idx in enumerate(indices):
        x=M+labelw+unitw+cellw*(j+.5)
        m=t['models'][idx].split('-',1)
        text(c,m[0],x,top-13,'Body',8.5,white,'center')
        text(c,m[-1],x,top-26,'Bold',10,white,'center')
    y=top-34
    rows=t['rows']
    natural=[]
    for r in rows:
        multiline=max([len(pretty(r['values'][i]).split('\n')) for i in indices]+[1])
        label=rowlabel(r,lang)
        if pdfmetrics.stringWidth(label,'Body',9.4)>labelw-15: multiline=max(multiline,2)
        natural.append(max(17,11*multiline+5))
    scale=min(1,(y-81)/sum(natural))
    if scale<.90: raise ValueError('Table too tall '+str(t['printedPage']))
    for ri,(r,h0) in enumerate(zip(rows,natural)):
        h=h0*scale
        if ri%2==0:
            c.setFillColor(PALE); c.rect(M,y-h,W-2*M,h,fill=1,stroke=0)
        if normkey(r) in {'size','size_inch','output'}:
            c.setStrokeColor(HAIR); c.setLineWidth(.7); c.line(M,y,W-M,y)
        label=rowlabel(r,lang)
        para(c,label,M+9,y-3,labelw-16,9.4*scale,INK,leading=10.4*scale)
        unit=str(r.get('unit','')).replace('pcs/minute','Stück/min' if lang=='de' else 'pezzi/min').replace('pcs/min','Stück/min' if lang=='de' else 'pezzi/min').replace('ton','t')
        unit=unit.replace('Stück/min','pezzi/min') if lang=='it' else unit
        if unit in ('inch','Zoll'): unit='Zoll' if lang=='de' else 'pollici'
        if unit=='Zoll / metrisch': unit=''
        text(c,unit,M+labelw+unitw/2,y-h/2-3,size=7.5,color=GREY,align='center')
        for j,idx in enumerate(indices):
            lines=pretty(r['values'][idx]).split('\n'); x=M+labelw+unitw+cellw*(j+.5)
            size=10*scale
            while max([pdfmetrics.stringWidth(z,'Bold',size) for z in lines]+[0])>cellw-10: size-=.2
            if size<7.6: raise ValueError('Cell too narrow '+t['models'][idx]+' '+str(lines))
            for li,line in enumerate(lines):
                text(c,line,x,y-h/2+(len(lines)-1)*5-li*10-3,'Bold',size,INK,'center')
        y-=h
    c.setStrokeColor(HAIR); c.line(M,y,W-M,y)
    para(c,d['footer_note'],M,min(y-12,65),W-2*M,7.7,GREY,leading=9.6)
    footer(c,lang,page,f"{d['original']} {t['printedPage']}")
    c.showPage()

def cover(c,lang,count,online_count):
    d=L[lang]; c.bookmarkPage('cover'); c.addOutlineEntry(d['catalog'],'cover',level=0)
    text(c,'JERN YAO',M,H-48,'Bold',15,NAVY)
    text(c,'2023 / 04',W-M,H-48,'Body',12,GREY,'right')
    text(c,d['title'],M,H-109,'Serif',34 if lang=='de' else 30,NAVY)
    text(c,d['subtitle'],M,H-139,'Body',15,GREY)
    c.setStrokeColor(ORANGE); c.setLineWidth(2); c.line(M,H-158,M+54,H-158)
    c.drawImage(str(ROOT/'docs/assets/jbp-41b6s.jpg'),190,63,width=620,height=340,preserveAspectRatio=True,anchor='c',mask='auto')
    text(c,d['edition'],M,126,'Bold',12,NAVY)
    para(c,d['coverline'],M,107,185,10,GREY)
    text(c,f"{count} "+('Tabellenmodelle' if lang=='de' else 'modelli nelle tabelle'),M,65,'Body',11,NAVY)
    text(c,f'{online_count} im Online-Konfigurator' if lang=='de' else f'{online_count} nel configuratore online',M,49,'Body',9,GREY)
    footer(c,lang,1,'jernyao.de')
    c.showPage()

def contents(c,lang,tables,plan):
    d=L[lang]; header(c,lang,d['edition']); c.bookmarkPage('contents'); c.addOutlineEntry(d['contents'],'contents',level=0)
    text(c,d['contents'],M,H-80,'Serif',25,NAVY)
    groups={}
    for ti,t in enumerate(tables):
        fam=t.get('seriesHeading',t['family']); g=groups.setdefault(fam,{'start':plan[ti][0],'end':plan[ti][-1],'models':0,'tables':[]})
        g['end']=plan[ti][-1]; g['models']+=len(t['models']); g['tables'].append(ti)
    y=H-116
    for fam,g in groups.items():
        text(c,fam,M,y,'SerifBold',17,NAVY)
        text(c,d['families'].get(fam,fam),M+100,y,'Body',11,INK)
        text(c,f"{g['models']} "+d['models'],W-175,y,'Body',9,GREY)
        text(c,str(g['start'])+' - '+str(g['end']),W-M,y,'Bold',11,NAVY,'right')
        c.linkRect('',f"table-{g['tables'][0]}",(M,y-8,W-M,y+16),relative=0,thickness=0)
        c.setStrokeColor(HAIR); c.line(M,y-13,W-M,y-13); y-=35
    para(c,'Die Baureihen und Modellkennungen folgen dem Originalkatalog.' if lang=='de' else 'Le serie e le sigle dei modelli seguono il catalogo originale.',M,y-5,W-2*M,10,GREY)
    footer(c,lang,2); c.showPage()

def guide(c,lang):
    d=L[lang]; header(c,lang,d['edition']); c.bookmarkPage('guide'); c.addOutlineEntry(d['guide'],'guide',level=0)
    text(c,d['guide'],M,H-80,'Serif',25,NAVY)
    colw=(W-2*M-34)/2
    for i,(title,body) in enumerate(d['notes']):
        col=i//3; row=i%3; x=M+col*(colw+34); y=H-116-row*132
        text(c,title,x,y,'Bold',12,NAVY)
        used=para(c,body,x,y-14,colw,10,leading=13)
        assert used<110,(title,used)
    footer(c,lang,3); c.showPage()

def endpage(c,lang,page,facts):
    d=L[lang]; header(c,lang,d['edition']); c.bookmarkPage('source'); c.addOutlineEntry(d['imprint'],'source',level=0)
    text(c,d['imprint'],M,H-80,'Serif',25,NAVY)
    y=H-120
    y-=para(c,d['retypeset'],M,y,640,12,leading=17)+28
    source_label=('Quelle: Werkskatalog Jern Yao Enterprises Co., Ltd.' if lang=='de'
                  else 'Fonte: catalogo del costruttore Jern Yao Enterprises Co., Ltd.')
    text(c,source_label,M,y,'Bold',11,NAVY); y-=20
    edition=('Ausgabe ' if lang=='de' else 'Edizione ')+'2023.04 V001 (EN / '
    text(c,edition,M,y,size=11)
    language_x=M+pdfmetrics.stringWidth(edition,'Body',11)
    text(c,'中文',language_x,y,'CJK',11)
    text(c,')',language_x+pdfmetrics.stringWidth('中文','CJK',11),y,size=11)
    y-=30
    label='Originalkatalog auf jernyao.de' if lang=='de' else 'Catalogo originale su jernyao.de'
    text(c,label,M,y,'Bold',11,NAVY)
    c.linkURL('https://jernyao.de/downloads/jern-yao-specifications-2023-04-en-zh.pdf',(M,y-3,M+300,y+13),relative=0)

    # Primary contact stays with an internally forwarded copy of either edition.
    card_top=y-22; card_bottom=card_top-130; contact_x=M+18
    c.setFillColor(PALE); c.rect(M,card_bottom,W-2*M,130,fill=1,stroke=0)
    c.setFillColor(ORANGE); c.rect(M,card_bottom,3,130,fill=1,stroke=0)
    contact_heading=('Exklusivvertretung Deutschland · Österreich · Schweiz' if lang=='de'
                     else 'Rappresentanza esclusiva per Germania · Austria · Svizzera')
    text(c,contact_heading,contact_x,card_top-22,'Bold',12,NAVY)
    text(c,'Hans Möhling',contact_x,card_top-51,'Serif',21,NAVY)
    contact_y=card_top-78
    email='info@jernyao.de'; separator='  ·  '; telephone='+49 171 10 700 10'
    text(c,email+separator+telephone,contact_x,contact_y,size=13)
    email_width=pdfmetrics.stringWidth(email,'Body',13)
    phone_x=contact_x+pdfmetrics.stringWidth(email+separator,'Body',13)
    c.linkURL('mailto:'+email,(contact_x,contact_y-3,contact_x+email_width,contact_y+13),relative=0)
    c.linkURL('tel:+491711070010',(phone_x,contact_y-3,phone_x+pdfmetrics.stringWidth(telephone,'Body',13),contact_y+13),relative=0)
    web_y=card_top-101
    website='https://jernyao.de/' if lang=='de' else 'https://jernyao.de/it/'
    text(c,website,contact_x,web_y,'Bold',11,NAVY)
    c.linkURL(website,(contact_x,web_y-3,contact_x+pdfmetrics.stringWidth(website,'Bold',11),web_y+12),relative=0)

    # Current manufacturer identity is separate from the representative above.
    # Historical Taiwan / Shanghai sales contacts stay in the unchanged original PDF.
    y=card_bottom-25
    text(c,'Hersteller und Stammsitz' if lang=='de' else 'Costruttore e sede centrale',M,y,'Bold',11,NAVY)
    y-=20
    english_name='JERN YAO ENTERPRISES CO., LTD.'
    text(c,english_name,M,y,'Bold',10,INK)
    chinese_x=M+pdfmetrics.stringWidth(english_name,'Bold',10)+10
    text(c,'正曜企業股份有限公司',chinese_x,y,'CJK',9,INK)
    y-=18
    text(c,'No. 109, Shengli Rd., Rende Dist., Tainan City 71758, Taiwan (R.O.C.)',M,y,size=9.5,color=GREY)
    y-=15
    text(c,'Unified Business No. (Taiwan): 22965105',M,y,size=9.5,color=GREY)
    y-=15
    role='Chairman: '
    text(c,role,M,y,size=9.5,color=GREY)
    name_x=M+pdfmetrics.stringWidth(role,'Body',9.5)
    text(c,'蔡念祖',name_x,y,'CJK',9.5,GREY)
    text(c,' (Alec Tsai)',name_x+pdfmetrics.stringWidth('蔡念祖','CJK',9.5),y,size=9.5,color=GREY)
    y-=21
    para(c,'Anfragen, Lieferantenanlage und technische Projektierung über Hans Möhling: info@jernyao.de.' if lang=='de' else 'Richieste, anagrafica fornitori e progettazione tecnica tramite Hans Möhling: info@jernyao.de.',M,y,W-2*M,9.5,GREY)
    footer(c,lang,page); c.showPage()

def load():
    data=json.loads((HERE/'tables-2023-04.json').read_text(encoding='utf-8'))
    tables=sorted(data['tables'],key=lambda t:(t['pdfPage'],t['printedPage']))
    for t in tables:
        n=len(t['models'])
        assert n and len(set(t['models']))==n
        for r in t['rows']:
            assert len(r['values'])==n,(t['printedPage'],r['key'],len(r['values']),n)
            rowlabel(r,'it')
    return tables,data.get('coverFacts',{})

def main():
    tables,facts=load(); plan={}; page=4
    for ti,t in enumerate(tables):
        ch=chunks(len(t['models'])); plan[ti]=list(range(page,page+len(ch))); page+=len(ch)
    models=[m for t in tables for m in t['models']]
    assert len(models)==len(set(models)), 'Duplicate source models'
    online_html=(ROOT/'docs/konfigurator/index.html').read_text(encoding='utf-8')
    online_json=re.search(r'<script id="daten" type="application/json">(.*?)</script>',online_html,re.S)
    assert online_json, 'Missing online model dataset'
    online_count=len({m['m'] for m in json.loads(online_json.group(1))})
    for lang in ['de','it']:
        filename='jern-yao-spezifikationen-2023-04-de.pdf' if lang=='de' else 'jern-yao-specifiche-tecniche-2023-04-it.pdf'
        c=canvas.Canvas(str(OUT/filename),pagesize=(W,H),pageCompression=1)
        c.setTitle(L[lang]['catalog']+' | Jern Yao | '+L[lang]['edition']); c.setAuthor('jernyao.de · Hans Möhling')
        c.setSubject('Jern Yao 2023.04 V001'); c.setViewerPreference('DisplayDocTitle','true')
        cover(c,lang,len(models),online_count); contents(c,lang,tables,plan); guide(c,lang)
        for ti,t in enumerate(tables):
            ch=chunks(len(t['models']))
            c.bookmarkPage(f'table-{ti}'); c.addOutlineEntry(t['family']+' · '+t['models'][0]+' - '+t['models'][-1],f'table-{ti}',level=0)
            for ci,idx in enumerate(ch): tablepage(c,t,idx,ci+1,len(ch),lang,plan[ti][ci])
        endpage(c,lang,page,facts); c.save()
        print(filename,(OUT/filename).stat().st_size,'bytes',page,'pages')
    manifest={'sourceSha256':hashlib.sha256((OUT/'jern-yao-specifications-2023-04-en-zh.pdf').read_bytes()).hexdigest(),'sourceUrl':SOURCE,'tables':len(tables),'models':len(models),'cells':sum(len(t['models'])*len(t['rows']) for t in tables),'pages':page,'pagePlan':plan}
    (HERE/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in manifest.items() if k!='pagePlan'},ensure_ascii=False))

if __name__=='__main__': main()
