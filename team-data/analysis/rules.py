exec(open('/Users/aryansubhash/Desktop/FDE-Hackathon-Ready-Kit/briefs/analysis/load.py').read())
import datetime as dt, re, json
TODAY=dt.date(2026,12,13)
HOL={dt.date(2026,12,25),dt.date(2026,12,28),dt.date(2027,1,1)}
def wd(d,n):
    while n>0:
        d+=dt.timedelta(1)
        if d.weekday()<5 and d not in HOL: n-=1
    return d
def D(m): return dt.date.fromisoformat(m['t'][:10])
BOUNCE=re.compile(r"(?i)undeliverable|couldn't be delivered|delivery has failed|wasn't found at|recipnotfound|mailer-daemon|postmaster")
OOO=re.compile(r"(?i)out of (the )?office|i'?m (currently )?away|on (annual |parental )?leave|will return|back (in the office )?on|return(ing)? on|limited access to (my )?email|automatic reply|auto-?reply")
DECL=re.compile(r"(?i)we'?ll pass|not something we'?ll consider|decided against|remove me|not interested|no interest|won'?t be (pursuing|taking)|not for us|please don'?t contact|unsubscribe|no need for debt|not a fit for us|we don'?t (use|take) debt")
REF=re.compile(r"(?i)best to talk to|sits with|copying (them|him|her)|speak to|right person|best person|handles (all )?(debt|financ)|now covers|reach (them|him|her) at|cc'?ing|copying in|looping in|get in touch with|contact (our|my) |is the (person|one) (to|who)|moved roles|left the company|no longer (at|with)")
NOTNOW=re.compile(r"(?i)parked|until q[1-4]|ping me then|not (looking|a priority|right now|for now|at the moment)|after our (next|series)|next round|once we'?ve closed|check back|revisit|reconnect|well funded|fully funded|mid-raise|maybe next year|later in|circle back|in a few months|not the right time|too early")
MEETC=re.compile(r"(?i)\d{1,2}:\d{2}[^\n]{0,40}(speak|talk) then|booked in via|booking link|^confirmed for|looking forward to it|see you (on )?(mon|tue|wed|thu|fri)|is confirmed|works, i'?ve (just )?sent|works\. i have sent|invite sent|sent (an|the) invite|has accepted this meeting|look forward to (speaking|meeting) (on|then)")
def classify(v):
    inb=[m for m in v if not m['ours'] or BOUNCE.search(m['subj']+' '+m['body'][:300])]
    last=v[-1]
    # bounce/ooo: system msg is the last inbound and no human reply after
    if any(m['type']=='eventMessage' and m['mmt'] in('meetingRequest','meetingAccepted') for m in v): return 'meeting_booked'
    human_in=[m for m in v if not m['ours']]
    if any(MEETC.search(m['body']) for m in v if (not m['ours'] or True)) and human_in: return 'meeting_booked'
    lastin=None
    for m in reversed(v):
        if not m['ours'] or m['folder']=='inbox': lastin=m;break
    if lastin is None: return 'awaiting_reply'
    b=lastin['subj']+' '+lastin['body']
    if BOUNCE.search(b): return 'bounced_ooo'
    if OOO.search(lastin['body']) and lastin is v[-1] : return 'bounced_ooo'
    if REF.search(lastin['body']): return 'referred'
    if DECL.search(lastin['body']): return 'declined'
    if NOTNOW.search(lastin['body']): return 'not_now'
    return 'awaiting_reply' if last['ours'] and last['folder']=='sentitems' else 'live'
if __name__=='__main__':
    pred={c:{'status':classify(v)} for c,v in threads.items()}
    json.dump(pred,open('rules_pred.json','w'))
    from collections import Counter
    print(Counter(p['status'] for p in pred.values()))
    for c,l in labels.items():
        if pred[c]['status']!=l['status']: print('MISS',c[:14],l['status'],'pred',pred[c]['status'])
