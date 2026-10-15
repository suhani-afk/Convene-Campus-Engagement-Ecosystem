import sqlite3,random,uuid,datetime,os
from pathlib import Path
P=Path(__file__).parent; random.seed(20261014)
def uid():return str(uuid.UUID(int=random.getrandbits(128),version=4))
today=datetime.date.today()
schema='''PRAGMA foreign_keys=ON;
CREATE TABLE colleges(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE,city TEXT NOT NULL,is_demo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,display_name TEXT NOT NULL,college_id TEXT REFERENCES colleges(id),department TEXT,study_year INTEGER CHECK(study_year BETWEEN 1 AND 6),avatar_url TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,is_demo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE user_roles(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,role TEXT NOT NULL CHECK(role IN ('student','organizer','admin')),PRIMARY KEY(user_id,role));
CREATE TABLE organizations(id TEXT PRIMARY KEY,college_id TEXT NOT NULL REFERENCES colleges(id),name TEXT NOT NULL,category TEXT NOT NULL,description TEXT,is_approved INTEGER NOT NULL DEFAULT 0,is_demo INTEGER NOT NULL DEFAULT 1,UNIQUE(college_id,name));
CREATE TABLE organization_members(id TEXT PRIMARY KEY,organization_id TEXT NOT NULL REFERENCES organizations(id),user_id TEXT NOT NULL REFERENCES users(id),role TEXT NOT NULL CHECK(role IN ('owner','manager','editor','viewer')),joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(organization_id,user_id));
CREATE TABLE venues(id TEXT PRIMARY KEY,college_id TEXT NOT NULL REFERENCES colleges(id),name TEXT NOT NULL,location TEXT);
CREATE TABLE events(id TEXT PRIMARY KEY,organization_id TEXT NOT NULL REFERENCES organizations(id),venue_id TEXT REFERENCES venues(id),title TEXT NOT NULL,description TEXT NOT NULL,category TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('draft','published','cancelled','completed')),starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,registration_opens_at TEXT NOT NULL,registration_closes_at TEXT NOT NULL,capacity INTEGER NOT NULL CHECK(capacity>0),poster_url TEXT,created_by TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(ends_at>starts_at), CHECK(registration_closes_at>=registration_opens_at));
CREATE TABLE registrations(id TEXT PRIMARY KEY,event_id TEXT NOT NULL REFERENCES events(id),user_id TEXT NOT NULL REFERENCES users(id),status TEXT NOT NULL CHECK(status IN ('confirmed','cancelled','waitlisted')),registered_at TEXT NOT NULL,UNIQUE(event_id,user_id));
CREATE TABLE tickets(id TEXT PRIMARY KEY,registration_id TEXT NOT NULL UNIQUE REFERENCES registrations(id),public_code TEXT NOT NULL UNIQUE,issued_at TEXT NOT NULL,revoked_at TEXT);
CREATE TABLE attendance(id TEXT PRIMARY KEY,ticket_id TEXT NOT NULL UNIQUE REFERENCES tickets(id),checked_in_at TEXT NOT NULL,checked_in_by TEXT NOT NULL REFERENCES users(id));
CREATE TABLE notifications(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0,1)),created_at TEXT NOT NULL);
CREATE TABLE notification_preferences(user_id TEXT PRIMARY KEY REFERENCES users(id),in_app INTEGER NOT NULL DEFAULT 1,email_enabled INTEGER NOT NULL DEFAULT 1);
CREATE TABLE audit_logs(id TEXT PRIMARY KEY,actor_id TEXT REFERENCES users(id),action TEXT NOT NULL,entity_type TEXT NOT NULL,entity_id TEXT,created_at TEXT NOT NULL,details TEXT);
CREATE INDEX idx_events_status_start ON events(status,starts_at);
CREATE INDEX idx_events_org ON events(organization_id);
CREATE INDEX idx_reg_event_status ON registrations(event_id,status);
CREATE INDEX idx_reg_user ON registrations(user_id);
CREATE INDEX idx_members_user ON organization_members(user_id);
CREATE INDEX idx_notifications_user ON notifications(user_id,created_at);
CREATE VIEW event_registration_stats AS SELECT e.id event_id,e.title,e.capacity,COUNT(CASE WHEN r.status='confirmed' THEN 1 END) confirmed_count,COUNT(CASE WHEN r.status='waitlisted' THEN 1 END) waitlisted_count FROM events e LEFT JOIN registrations r ON r.event_id=e.id GROUP BY e.id;
'''
(P/'schema.sql').write_text(schema)
db=P/'convene.db';db.unlink(missing_ok=True)
c=sqlite3.connect(db);c.executescript(schema)
colleges=['VIT Chennai','VIT Vellore','IIT Madras','Anna University','SRM Institute of Science and Technology','Sathyabama Institute of Science and Technology','SSN College of Engineering','Hindustan Institute of Technology and Science']
cities=['Chennai','Vellore','Chennai','Chennai','Kattankulathur','Chennai','Kalavakkam','Chennai']
college_ids=[]
for n,city in zip(colleges,cities):
 i=uid();college_ids.append(i);c.execute('INSERT INTO colleges VALUES (?,?,?,1)',(i,n,city))
first=['Aarav','Diya','Ishaan','Ananya','Vivaan','Meera','Aditya','Aditi','Rohan','Sana','Arjun','Nisha','Karthik','Priya','Neha','Rahul','Kavya','Dev','Tara','Siddharth'];last=['Sharma','Iyer','Patel','Nair','Rao','Kumar','Menon','Singh','Gupta','Reddy','Das','Jain','Bose','Krishnan']
user_ids=[]
for j in range(250):
 i=uid();user_ids.append(i);name=f'{random.choice(first)} {random.choice(last)}';c.execute('INSERT INTO users(id,email,display_name,college_id,department,study_year) VALUES (?,?,?,?,?,?)',(i,f'demo.student{j+1:03d}@example.test',name,random.choice(college_ids),random.choice(['Computer Science','Electronics','Mechanical','Business','AI & Data Science']),random.randint(1,4)));c.execute('INSERT INTO user_roles VALUES (?,?)',(i,'student'));c.execute('INSERT INTO notification_preferences(user_id) VALUES (?)',(i,))
for i in user_ids[:35]:c.execute('INSERT INTO user_roles VALUES (?,?)',(i,'organizer'))
for i in user_ids[35:37]:c.execute('INSERT INTO user_roles VALUES (?,?)',(i,'admin'))
org_names=['Microsoft Innovations Club','AI Research Circle','Coding Society','Robotics Forum','Enactus Chapter','Entrepreneurship Cell','Open Source Guild','Design Collective','Cultural Committee','Sports Council','Data Science Club','Cybersecurity Society','Sustainability Forum','Literary Circle','Photography Club','Innovation Lab','Music Society','Developer Community','Debate Society','Women in Tech']
org_ids=[]
for j,n in enumerate(org_names):
 i=uid();org_ids.append(i);c.execute('INSERT INTO organizations VALUES (?,?,?,?,?,1,1)',(i,college_ids[j%8],n,random.choice(['Technical','Cultural','Entrepreneurship','Social impact','Sports','Academic']),f'Fictional demonstration organization: {n}'))
for j,i in enumerate(org_ids):
 for k in range(4):
  u=user_ids[(j*4+k)%35];c.execute('INSERT OR IGNORE INTO organization_members(id,organization_id,user_id,role) VALUES (?,?,?,?)',(uid(),i,u,['owner','manager','editor','viewer'][k]))
venue_ids=[]
for j in range(16):
 i=uid();venue_ids.append(i);c.execute('INSERT INTO venues VALUES (?,?,?,?)',(i,college_ids[j%8],['Main Auditorium','Innovation Lab','Seminar Hall','Open Ground'][j%4],f'Campus Block {j%5+1}'))
titles=['AI Agent Buildathon','Campus Code Sprint','Sustainable Tech Challenge','UI/UX Design Jam','Robotics Showcase','Cybersecurity CTF','Open Source Day','Startup Pitch Night','Cloud Computing Workshop','Data Science Bootcamp','Cultural Open Mic','Sports Fest','Product Design Challenge','Mobile App Hackathon','Research Poster Day']
categories=['Hackathon','Workshop','Competition','Talk','Cultural','Sports','Community']
event_ids=[];event_meta=[]
for j in range(60):
 eid=uid();event_ids.append(eid); offset=(j-30)*4;start=today+datetime.timedelta(days=offset);start_dt=f'{start.isoformat()}T10:00:00';end_dt=f'{start.isoformat()}T17:00:00';open_dt=(start-datetime.timedelta(days=45)).isoformat()+'T09:00:00';close_dt=(start-datetime.timedelta(days=1)).isoformat()+'T23:59:00';status='cancelled' if j%19==0 else ('draft' if j%13==0 else ('completed' if offset<0 else 'published'));cap=random.choice([30,50,80,120,200]);orgidx=j%20;owner=user_ids[(orgidx*4)%35]
 c.execute('INSERT INTO events(id,organization_id,venue_id,title,description,category,status,starts_at,ends_at,registration_opens_at,registration_closes_at,capacity,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',(eid,org_ids[orgidx],venue_ids[j%16],f'{titles[j%len(titles)]} {j//len(titles)+1}',f'Fictional demo event focused on {titles[j%len(titles)].lower()}.',categories[j%7],status,start_dt,end_dt,open_dt,close_dt,cap,owner));event_meta.append((eid,status,cap,owner,start_dt))
# 1250 registrations distributed among non-draft, non-cancelled events, within capacity
eligible=[x for x in event_meta if x[1] in ('published','completed')]
assigned={e[0]:set() for e in eligible};reg_rows=[]
for _ in range(1250):
 options=[e for e in eligible if len(assigned[e[0]])<e[2]]
 if not options:break
 e=random.choice(options);u=random.choice(user_ids)
 if u in assigned[e[0]]:continue
 assigned[e[0]].add(u);reg_rows.append((e,u))
# fill to requested count safely
while len(reg_rows)<1250:
 options=[e for e in eligible if len(assigned[e[0]])<e[2]]
 if not options:break
 e=random.choice(options);u=random.choice([u for u in user_ids if u not in assigned[e[0]]]);assigned[e[0]].add(u);reg_rows.append((e,u))
ticket_rows=[]
for e,u in reg_rows:
 eid,status,cap,owner,start=e;rid=uid();reg_date=(datetime.datetime.fromisoformat(start)-datetime.timedelta(days=random.randint(2,25))).isoformat();c.execute('INSERT INTO registrations VALUES (?,?,?,?,?)',(rid,eid,u,'confirmed',reg_date));tid=uid();code=uuid.uuid4().hex+uuid.uuid4().hex;c.execute('INSERT INTO tickets VALUES (?,?,?,?,NULL)',(tid,rid,code,reg_date));ticket_rows.append((tid,e,reg_date))
past_tickets=[(tid,e,regdate) for tid,e,regdate in ticket_rows if e[1]=='completed'];random.shuffle(past_tickets)
for tid,e,regdate in past_tickets[:min(500,len(past_tickets))]:c.execute('INSERT INTO attendance VALUES (?,?,?,?)',(uid(),tid,e[4],e[3]))
for j in range(300):
 u=random.choice(user_ids);c.execute('INSERT INTO notifications VALUES (?,?,?,?,?,?,?)',(uid(),u,random.choice(['event_update','registration','reminder']),'Convene demo notification','This is fictional demonstration content.',random.randint(0,1),(datetime.datetime.now()-datetime.timedelta(days=random.randint(0,90))).isoformat()))
for j in range(100):c.execute('INSERT INTO audit_logs VALUES (?,?,?,?,?,?,?)',(uid(),random.choice(user_ids[:37]),'demo.activity','event',random.choice(event_ids),(datetime.datetime.now()-datetime.timedelta(days=random.randint(0,90))).isoformat(),'Fictional audit example, not a real security event'))
c.commit();print({t:c.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0] for t in ['colleges','users','organizations','organization_members','events','registrations','tickets','attendance','notifications','audit_logs']});print('FK check',c.execute('PRAGMA foreign_key_check').fetchall());c.close()
