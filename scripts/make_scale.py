# Real-size synthetic fixture (test data): ~627 messages, 300 companies, 95 signals. Usage: python3 make_scale.py <outdir>
import json, os, random, sys, datetime as dt
random.seed(11); OUT=sys.argv[1]; os.makedirs(OUT, exist_ok=True)
team=json.load(open(os.path.join(os.path.dirname(__file__),"..","fixtures","team.json")))
A=["North","Blue","Iron","Silver","Bright","Clear","Swift","Deep","Open","True","Red","Green","Prime","Nova","Terra","Apex"]; B=["loop","stack","grid","path","wave","field","forge","line","mind","port","scale","shift","signal","works","labs","flow","bridge","layer","craft"]
VCS=[("Balderton","Jane Hart"),("Index Ventures","Omar Patel"),("Atomico","Lena Berg"),("LocalGlobe","Sam Reid"),("Seedcamp","Ana Costa"),("Notion Capital","Tom Hale")]
cos=[]; seen=set()
while len(cos)<300:
  n=random.choice(A)+random.choice(B)
  if n in seen: continue
  seen.add(n); d=n.lower()+random.choice([".io",".com",".ai",".co.uk"]); first=random.choice(["Alex","Sam","Jo","Priya","Max","Ella","Noah","Ivy","Leo","Mia"]); last=random.choice(["Reed","Shah","Kim","Ford","Hale","Ng","Ross","Diaz"])
  vc=random.choice(VCS)
  cos.append({"company_id":f"C{len(cos)+1:03d}","name":n,"domain":d,"owner":random.choice(team)["email"],"stage":random.choice(["Prospect","Contacted","Qualified"]),"sector":random.choice(["Fintech","SaaS","Climate","Health"]),"last_round":random.choice(["Series A","Series B"]),
   "investors":[{"firm":vc[0],"partner":vc[1],"email":vc[1].split()[0].lower()+"@"+vc[0].lower().replace(" ","")+".com"}],"contacts":[{"name":f"{first} {last}","email":f"{first.lower()}@{d}","title":"CEO"}]})
T=dt.datetime(2026,12,13,9); msgs=[]; labels=[]; k=0
R={"Live":"Thanks, interesting. What size of facility would you consider for us?","Meeting booked":"Great, Tuesday 15 December at 2pm works, invite sent.","Not now":"Not right now, come back after our Series B in Q2.","Referred":"Please speak to our CFO, kim.cfo@{d}, she handles funding.","Declined":"Thanks but we will pass, not interested in debt."}
def m(conv,frm,to,subj,body,days,auto=None):
  global k; k+=1
  h=[{"name":"Auto-Submitted","value":"auto-replied"}] if auto else []
  msgs.append({"id":f"M{k:05d}","conversationId":conv,"subject":subj,"from":{"emailAddress":{"name":frm[0],"address":frm[1]}},"toRecipients":[{"emailAddress":{"name":to[0],"address":to[1]}}],"ccRecipients":[],"sentDateTime":(T-dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ"),"bodyPreview":body[:200],"body":{"contentType":"text","content":body},"internetMessageHeaders":h})
for i,c in enumerate(cos[:265]):
  u=random.choice(team); me=(u["name"],u["email"]); them=(c["contacts"][0]["name"],c["contacts"][0]["email"]); conv=f"CONV{i:04d}"; s=f"Ashbrook x {c['name']}"
  st=random.choice(["Awaiting reply"]*3+["Live","Meeting booked","Not now","Referred","Declined","Bounced/OOO"]); d0=random.randint(5,40)
  m(conv,me,them,s,f"Hi {them[0].split()[0]}, would non-dilutive capital help {c['name']}? Best, {u['name'].split()[0]}",d0)
  if st=="Awaiting reply": m(conv,me,them,"RE: "+s,"Just bumping this up. Best",max(1,d0-8)) if random.random()<.5 else None
  elif st=="Bounced/OOO": m(conv,("Auto",them[1]),me,"Automatic reply: "+s,"I am out of the office until 6 January.",d0,auto=True)
  else: m(conv,them,me,"RE: "+s,R[st].format(d=c["domain"]),max(1,d0-3))
  if i<40: labels.append({"conversationId":conv,"status":st})
sig=[{"id":f"S{j}","company":c["name"],"domain":c["domain"],"date":(T-dt.timedelta(days=random.randint(1,120))).strftime("%Y-%m-%d"),"type":"funding","headline":f"{c['name']} raises £{random.randint(5,40)}M","amount":"£10M"} for j,c in enumerate(random.sample(cos,95))]
for n,o in [("team.json",team),("crm_export.json",cos),("mailbox.json",{"value":msgs}),("signals.json",sig),("labels_dev.json",labels)]: json.dump(o,open(os.path.join(OUT,n),"w"))
print(len(msgs),"messages",len(cos),"companies",len(sig),"signals")
