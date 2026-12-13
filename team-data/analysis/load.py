import json, re, html
from collections import defaultdict
D='/Users/aryansubhash/Desktop/FDE-Hackathon-Ready-Kit/briefs/data/claret-outreach/'
mb=json.load(open(D+'mailbox.json'))
crm=json.load(open(D+'crm_export.json'))
sig=json.load(open(D+'signals.json'))
team=json.load(open(D+'team.json'))
labels={l['thread_id']:l for l in json.load(open(D+'labels_dev.json'))['labels']}
OURS='ashbrookgc.com'
def strip_html(s):
    s=re.sub(r'(?i)<br\s*/?>|</p>|</div>|<hr[^>]*>','\n',s)
    s=re.sub(r'<[^>]+>','',s); s=html.unescape(s)
    return re.sub(r'\n\s*\n+','\n',s).strip()
QRE=re.compile(r'(?m)^(_{5,}|-{3,}\s*Original Message|From:\s.*$\n(Sent|Date):)')
def strip_quote(t):
    m=QRE.search(t)
    return t[:m.start()].strip() if m else t
msgs=[]
for box in mb['mailboxes']:
    folders={f['id']:f['wellKnownName'] for f in box['mailFolders']}
    for m in box['value']:
        a=m['from']['emailAddress']['address'].lower()
        full=strip_html(m['body']['content'])
        msgs.append(dict(box=box['userPrincipalName'],uid=box['user_id'],folder=folders.get(m['parentFolderId']),
          type=m['@odata.type'].split('.')[-1],mmt=m.get('meetingMessageType'),start=(m.get('startDateTime') or {}).get('dateTime'),
          cid=m['conversationId'],t=m['sentDateTime'],frm=a,frmname=m['from']['emailAddress'].get('name'),
          ours=a.endswith('@'+OURS),to=[r['emailAddress']['address'].lower() for r in m['toRecipients']],
          cc=[r['emailAddress']['address'].lower() for r in m['ccRecipients']],subj=m['subject'],
          full=full,body=strip_quote(full),hasq=bool(QRE.search(full)),headers=m.get('internetMessageHeaders'),raw=m))
threads=defaultdict(list)
for m in msgs: threads[m['cid']].append(m)
for c in threads: threads[c].sort(key=lambda m:m['t'])
