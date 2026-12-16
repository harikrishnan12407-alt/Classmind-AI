import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowRight, AudioLines, BookOpen, BrainCircuit, Check,
  ChevronDown, CircleHelp, Clock3, FileAudio, FileText, GraduationCap, Headphones,
  History, Languages, LayoutDashboard, Lightbulb, ListChecks, LogOut, Menu, Mic,
  Moon, MoreHorizontal, Play, Plus, Search, Send, Settings, ShieldCheck, Sparkles,
  Square, Sun, UploadCloud, WandSparkles, X, Zap
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { runAI } from './lib/ai'

type Lecture = { id: string; title: string; subject: string; date: string; duration: string; transcript: string; status: string }
type Tab = 'Overview' | 'My Lectures' | 'AI Notes' | 'Question Studio' | 'AI Tutor' | 'Smart Revision' | 'Settings'

const starter: Lecture[] = [
  { id: '1', title: 'Introduction to Data Structures', subject: 'Computer Science', date: 'Today · 10:30 AM', duration: '42 min', transcript: 'Data structures are ways of organizing and storing data so that they can be accessed and modified efficiently. Common examples include arrays, linked lists, stacks, queues, trees and graphs.', status: 'Ready' },
  { id: '2', title: 'Object Oriented Programming', subject: 'Java Programming', date: 'Yesterday · 2:15 PM', duration: '56 min', transcript: 'Object oriented programming organizes software around objects. The four core principles are encapsulation, inheritance, polymorphism and abstraction.', status: 'Ready' },
  { id: '3', title: 'Operating System Concepts', subject: 'Computer Science', date: 'Dec 12 · 9:00 AM', duration: '38 min', transcript: 'An operating system manages computer hardware and software resources and provides common services for programs.', status: 'Ready' },
]

const nav: { name: Tab; icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', icon: LayoutDashboard }, { name: 'My Lectures', icon: Headphones },
  { name: 'AI Notes', icon: FileText }, { name: 'Question Studio', icon: ListChecks },
  { name: 'AI Tutor', icon: BrainCircuit }, { name: 'Smart Revision', icon: Zap },
]

function App() {
  const [tab, setTab] = useState<Tab>('Overview')
  const [lectures, setLectures] = useState<Lecture[]>(starter)
  const [selected, setSelected] = useState<Lecture>(starter[0])
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [transcript, setTranscript] = useState(starter[0].transcript)
  const [language, setLanguage] = useState('Tamil + English')
  const [dark, setDark] = useState(true)
  const [search, setSearch] = useState('')
  const [aiOutput, setAiOutput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<{role:string; text:string}[]>([
    { role: 'assistant', text: 'Vanakkam! I’m your ClassMind AI tutor. Ask me anything about your lectures. I can explain in Tamil or English.' }
  ])
  const [user, setUser] = useState<string | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<number | null>(null)
  const [audioUrl, setAudioUrl] = useState('')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user.email ?? null))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user.email ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!recording) return
    timerRef.current = window.setInterval(() => setSeconds(s => s + 1), 1000)
    return () => { if (timerRef.current) window.clearInterval(timerRef.current) }
  }, [recording])

  const filtered = useMemo(() => lectures.filter(l => `${l.title} ${l.subject}`.toLowerCase().includes(search.toLowerCase())), [lectures, search])
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  async function signIn(e: React.FormEvent) {
    e.preventDefault(); setError('')
    if (!supabase) { setError('Supabase is not configured yet. Add your credentials to .env.'); return }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message); else setAuthOpen(false)
  }
  async function signUp() {
    setError('')
    if (!supabase) { setError('Supabase is not configured yet. Add your credentials to .env.'); return }
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) setError(error.message); else setError('Check your email to confirm your account.')
  }
  async function signOut() { await supabase?.auth.signOut(); setUser(null) }

  async function startRecording() {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = e => { if (e.data.size) chunksRef.current.push(e.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const url = URL.createObjectURL(blob); setAudioUrl(url)
        stream.getTracks().forEach(track => track.stop())
      }
      mediaRef.current = recorder; recorder.start(); setSeconds(0); setRecording(true)
    } catch { setError('Microphone permission was denied or recording is unavailable. Allow microphone access and try again.') }
  }
  function stopRecording() {
    mediaRef.current?.stop(); setRecording(false)
  }
  async function saveRecording() {
    const blob = await fetch(audioUrl).then(r => r.blob())
    const id = crypto.randomUUID()
    const title = `New Lecture ${new Date().toLocaleDateString()}`
    if (supabase && user) {
      const path = `${id}/lecture-${Date.now()}.webm`
      const { error: uploadError } = await supabase.storage.from('lecture-audio').upload(path, blob, { contentType: blob.type })
      if (uploadError) { setError(uploadError.message); return }
      const { error: dbError } = await supabase.from('lectures').insert({ id, title, subject: 'Uncategorized', audio_path: path, duration_seconds: seconds, status: 'uploaded' })
      if (dbError) { setError(dbError.message); return }
    }
    const item = { id, title, subject: 'Uncategorized', date: 'Just now', duration: time, transcript: '', status: 'Uploaded' }
    setLectures(prev => [item, ...prev]); setSelected(item); setTab('My Lectures'); setAudioUrl('')
  }
  async function generate(action: 'notes'|'summary'|'questions'|'revision') {
    setBusy(true); setError(''); setAiOutput('')
    try {
      const data = await runAI(action, { transcript, language, lecture_id: selected.id })
      setAiOutput(data.output ?? data.result ?? JSON.stringify(data, null, 2))
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.') }
    finally { setBusy(false) }
  }
  async function sendQuestion(e: React.FormEvent) {
    e.preventDefault(); if (!question.trim()) return
    const q = question; setQuestion(''); setMessages(m => [...m, { role: 'user', text: q }]); setBusy(true); setError('')
    try {
      const data = await runAI('tutor', { question: q, transcript, language, lecture_id: selected.id })
      setMessages(m => [...m, { role: 'assistant', text: data.output ?? data.answer ?? 'No answer returned.' }])
    } catch (e) { setError(e instanceof Error ? e.message : 'AI tutor request failed.') }
    finally { setBusy(false) }
  }
  function downloadText() {
    const blob = new Blob([aiOutput || transcript], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'classmind-study-material.txt'; a.click(); URL.revokeObjectURL(url)
  }

  return <div className={dark ? 'app dark' : 'app light'}>
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
    <aside className={`sidebar glass ${mobileNav ? 'mobile-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><GraduationCap size={22}/></div><div><b>ClassMind<span> AI</span></b><small>YOUR AI STUDY SPACE</small></div><button className="icon-btn mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace"><span className="workspace-dot"/><span>Personal workspace</span><ChevronDown size={14}/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(item => <button key={item.name} className={`nav-item ${tab === item.name ? 'active' : ''}`} onClick={() => { setTab(item.name); setMobileNav(false); setError('') }}><item.icon size={18}/><span>{item.name}</span>{item.name === 'AI Tutor' && <i className="new-pill">NEW</i>}</button>)}</nav>
      <div className="nav-label tools-label">YOUR LIBRARY</div>
      <button className="nav-item" onClick={() => setTab('My Lectures')}><History size={18}/><span>Recent activity</span></button>
      <div className="sidebar-bottom">
        <div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={17}/></div><b>Learn smarter with AI</b><p>Turn every lecture into your next breakthrough.</p><button onClick={() => setTab('AI Notes')}>Explore AI tools <ArrowRight size={14}/></button></div>
        <button className="nav-item" onClick={() => setTab('Settings')}><Settings size={18}/><span>Settings</span></button>
        {user ? <button className="nav-item" onClick={signOut}><LogOut size={18}/><span>Sign out</span></button> : <button className="nav-item" onClick={() => setAuthOpen(true)}><ShieldCheck size={18}/><span>Sign in</span></button>}
        <div className="profile-row"><div className="avatar">S</div><div className="profile-copy"><b>{user ? user.split('@')[0] : 'Student account'}</b><small>{user ?? 'Local preview mode'}</small></div><MoreHorizontal size={18}/></div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={() => setMobileNav(true)}><Menu size={20}/></button><div className="crumb">Workspace <span>/</span> <b>{tab}</b></div><div className="top-actions"><div className="language-select"><Languages size={15}/><select value={language} onChange={e => setLanguage(e.target.value)}><option>Tamil + English</option><option>English</option><option>Tamil</option></select></div><button className="icon-btn" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><button className="avatar small" onClick={() => user ? setTab('Settings') : setAuthOpen(true)}>S</button></div></header>

      <div className="content">
        {error && <div className="alert"><CircleHelp size={17}/><span>{error}</span><button onClick={() => setError('')}><X size={15}/></button></div>}
        {tab === 'Overview' && <Overview lectures={lectures} setTab={setTab} onRecord={startRecording} recording={recording} time={time} onStop={stopRecording} audioUrl={audioUrl} onSave={saveRecording} />}
        {tab === 'My Lectures' && <section><PageHeading eyebrow="YOUR KNOWLEDGE LIBRARY" title="My Lectures" subtitle="Every class, organized and ready to learn from." action={<button className="primary-btn" onClick={startRecording}><Plus size={17}/> New recording</button>}/><div className="searchbar glass"><Search size={17}/><input placeholder="Search lectures or subjects..." value={search} onChange={e => setSearch(e.target.value)}/></div><div className="lecture-list">{filtered.map(l => <button className={`lecture-row glass ${selected.id === l.id ? 'chosen' : ''}`} key={l.id} onClick={() => { setSelected(l); setTranscript(l.transcript) }}><div className="lecture-icon"><FileAudio size={20}/></div><div className="lecture-info"><b>{l.title}</b><small>{l.subject} · {l.date}</small></div><span className="duration">{l.duration}</span><span className="status">{l.status}</span><ArrowRight size={17}/></button>)}</div><div className="panel glass transcript-panel"><div className="panel-heading"><div><span className="eyebrow">SELECTED LECTURE</span><h3>{selected.title}</h3></div><span className="status">Saved locally</span></div><textarea value={transcript} onChange={e => setTranscript(e.target.value)} placeholder="Your lecture transcript will appear here. You can also paste lecture text to generate study materials."/><div className="panel-actions"><span className="muted">Transcript editor · {transcript.trim().split(/\s+/).filter(Boolean).length} words</span><button className="secondary-btn" onClick={() => generate('notes')}><Sparkles size={15}/> Generate notes</button></div></div></section>}
        {tab === 'AI Notes' && <AIStudio title="Your notes, made brilliant." subtitle="Transform a lecture transcript into structured, exam-ready study notes." transcript={transcript} setTranscript={setTranscript} output={aiOutput} busy={busy} onGenerate={() => generate('notes')} onDownload={downloadText} />}
        {tab === 'Question Studio' && <AIStudio title="Practice with purpose." subtitle="Create questions from your actual lecture content — from quick checks to long answers." transcript={transcript} setTranscript={setTranscript} output={aiOutput} busy={busy} onGenerate={() => generate('questions')} onDownload={downloadText} questions />}
        {tab === 'Smart Revision' && <AIStudio title="Make knowledge stick." subtitle="Build a focused revision guide from what you learned in class." transcript={transcript} setTranscript={setTranscript} output={aiOutput} busy={busy} onGenerate={() => generate('revision')} onDownload={downloadText} />}
        {tab === 'AI Tutor' && <section><PageHeading eyebrow="YOUR PERSONAL STUDY PARTNER" title="Ask ClassMind AI" subtitle="Clear explanations, patient guidance, in the language you learn best."/><div className="tutor-layout"><div className="chat-panel glass"><div className="chat-head"><div className="ai-orb"><BrainCircuit size={21}/></div><div><b>ClassMind Tutor</b><small><span className="online-dot"/> Ready to help · {language}</small></div><span className="model-tag">AI TUTOR</span></div><div className="messages">{messages.map((m,i) => <div key={i} className={`message ${m.role}`}><div className="message-avatar">{m.role === 'assistant' ? <Sparkles size={15}/> : 'S'}</div><div className="bubble">{m.text}</div></div>)}{busy && <div className="typing">ClassMind is thinking…</div>}</div><form className="chat-input" onSubmit={sendQuestion}><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask anything about your lecture..."/><button className="send-btn" disabled={busy}><Send size={17}/></button></form><div className="chat-foot">AI can make mistakes. Verify important academic information.</div></div><div className="suggestions glass"><span className="eyebrow">TRY ASKING</span>{['Explain this topic in simple Tamil','Give me an example','What are the key points?','Create a 5-mark answer'].map(q => <button key={q} onClick={() => setQuestion(q)}>{q}<ArrowDownRight size={15}/></button>)}<div className="context-card"><BookOpen size={17}/><div><b>Lecture context</b><small>{selected.title}</small></div></div></div></div></section>}
        {tab === 'Settings' && <section><PageHeading eyebrow="PREFERENCES" title="Settings" subtitle="Make ClassMind feel like your own learning space."/><div className="settings-grid"><div className="panel glass"><h3>Learning preferences</h3><label>Response language</label><select className="field" value={language} onChange={e => setLanguage(e.target.value)}><option>Tamil + English</option><option>English</option><option>Tamil</option></select><label>Appearance</label><button className="secondary-btn full" onClick={() => setDark(!dark)}>{dark ? 'Switch to light mode' : 'Switch to dark mode'}</button></div><div className="panel glass"><h3>Account & connection</h3><p className="muted">{user ? `Signed in as ${user}` : 'You are viewing the app in local preview mode.'}</p><div className={`connection ${isSupabaseConfigured ? 'connected' : ''}`}><span/>{isSupabaseConfigured ? 'Supabase credentials configured' : 'Supabase not configured'}</div><button className="secondary-btn full" onClick={() => setAuthOpen(true)}>{user ? 'Account connected' : 'Connect account'}</button></div></div></section>}
      </div>
      <footer className="footer"><span>© 2025 ClassMind AI</span><span><span className="online-dot"/> Your learning space, always ready.</span></footer>
    </main>

    {recording && <div className="recording-float glass"><div className="record-dot"/><div><b>Recording lecture</b><small>Keep this tab open while recording</small></div><strong>{time}</strong><button className="stop-btn" onClick={stopRecording}><Square size={13} fill="currentColor"/> Stop</button></div>}
    {audioUrl && !recording && <div className="recording-float glass"><div className="lecture-icon"><Check size={18}/></div><div><b>Recording ready</b><small>Preview before saving</small></div><audio controls src={audioUrl}/><button className="primary-btn compact" onClick={saveRecording}>Save lecture</button><button className="icon-btn" onClick={() => setAudioUrl('')}><X size={16}/></button></div>}
    {authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><form className="auth-modal glass" onSubmit={signIn} onClick={e => e.stopPropagation()}><button type="button" className="modal-close icon-btn" onClick={() => setAuthOpen(false)}><X size={18}/></button><div className="brand-mark large"><GraduationCap size={25}/></div><h2>Welcome to ClassMind</h2><p>Sign in to sync your learning across devices.</p><input className="field" type="email" required placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)}/><input className="field" type="password" required placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}/>{error && <small className="error-text">{error}</small>}<button className="primary-btn full">Sign in <ArrowRight size={16}/></button><button type="button" className="text-btn" onClick={signUp}>Create a new account</button></form></div>}
  </div>
}

function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>
}

function Overview({ lectures, setTab, onRecord, recording, time, onStop, audioUrl, onSave }: { lectures: Lecture[]; setTab:(t:Tab)=>void; onRecord:()=>void; recording:boolean; time:string; onStop:()=>void; audioUrl:string; onSave:()=>void }) {
  return <section><div className="welcome-row"><div><span className="eyebrow"><Sparkles size={13}/> YOUR LEARNING, ELEVATED</span><h1>Good to see you, <span>learner.</span></h1><p>Ready to turn today's lessons into tomorrow's knowledge?</p></div><div className="date-chip"><Clock3 size={15}/>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</div></div>
    <div className="hero-card"><div className="hero-glow"/><div className="hero-copy"><div className="hero-label"><span className="pulse-dot"/> YOUR AI STUDY COMPANION</div><h2>Every lecture has<br/><em>a brighter side.</em></h2><p>Capture your classes. Let AI organize the ideas, explain the hard parts, and help you prepare with confidence.</p><div className="hero-actions"><button className="white-btn" onClick={onRecord}><Mic size={17}/> Start recording</button><button className="glass-btn" onClick={() => setTab('AI Tutor')}>Explore AI tutor <ArrowRight size={16}/></button></div></div><div className="hero-visual"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="core-orb"><BrainCircuit size={47}/><Sparkles className="orb-spark" size={17}/></div><div className="float-chip chip-a"><AudioLines size={16}/> Live transcription</div><div className="float-chip chip-b"><WandSparkles size={16}/> Smart notes</div><div className="float-chip chip-c"><Activity size={16}/> Learning insights</div></div></div>
    <div className="stats-grid"><Stat icon={<Headphones size={18}/>} label="Total lectures" value={String(lectures.length).padStart(2,'0')} trend="Your knowledge library"/><Stat icon={<FileText size={18}/>} label="Study materials" value="08" trend="Notes & summaries"/><Stat icon={<Clock3 size={18}/>} label="Learning hours" value="12.5" trend="Time invested"/><Stat icon={<Zap size={18}/>} label="Revision streak" value="04 days" trend="Keep the momentum" /></div>
    <div className="section-row"><div><span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Recent lectures</h2></div><button className="text-btn" onClick={() => setTab('My Lectures')}>View all <ArrowRight size={15}/></button></div>
    <div className="recent-grid">{lectures.slice(0,3).map((l,i)=><div className="recent-card glass" key={l.id}><div className={`subject-icon color-${i}`}><BookOpen size={20}/></div><div className="recent-meta"><span>{l.subject}</span><span className="status">{l.status}</span></div><h3>{l.title}</h3><div className="recent-bottom"><span><Clock3 size={14}/>{l.duration}</span><span>{l.date}</span></div></div>)}</div>
    <div className="section-row"><div><span className="eyebrow">YOUR AI TOOLKIT</span><h2>Make more of every class</h2></div></div><div className="tools-grid">{[{icon:<FileText/>,title:'AI Notes',desc:'Clear, structured notes from any lecture.',tab:'AI Notes' as Tab},{icon:<ListChecks/>,title:'Question Studio',desc:'Practice with questions made for your syllabus.',tab:'Question Studio' as Tab},{icon:<BrainCircuit/>,title:'AI Tutor',desc:'Get patient explanations, in your language.',tab:'AI Tutor' as Tab},{icon:<Lightbulb/>,title:'Smart Revision',desc:'Turn key concepts into a focused review.',tab:'Smart Revision' as Tab}].map(t=><button className="tool-card glass" key={t.title} onClick={() => setTab(t.tab)}><div>{t.icon}</div><b>{t.title}</b><p>{t.desc}</p><ArrowRight size={16}/></button>)}</div>
    {audioUrl && <div className="panel glass"><b>Recording ready</b><audio controls src={audioUrl}/><button className="primary-btn" onClick={onSave}>Save lecture</button></div>}
    {recording && <div className="panel glass">Recording {time} <button className="stop-btn" onClick={onStop}>Stop</button></div>}
  </section>
}
function Stat({icon,label,value,trend}:{icon:React.ReactNode;label:string;value:string;trend:string}) { return <div className="stat-card glass"><div className="stat-top"><span>{icon}</span><ArrowDownRight size={15}/></div><small>{label}</small><strong>{value}</strong><em>{trend}</em></div> }
function AIStudio({title,subtitle,transcript,setTranscript,output,busy,onGenerate,onDownload,questions=false}:{title:string;subtitle:string;transcript:string;setTranscript:(v:string)=>void;output:string;busy:boolean;onGenerate:()=>void;onDownload:()=>void;questions?:boolean}) {
  return <section><PageHeading eyebrow="POWERED BY CLASSMIND INTELLIGENCE" title={title} subtitle={subtitle}/><div className="studio-grid"><div className="panel glass"><div className="panel-heading"><div><span className="eyebrow">SOURCE MATERIAL</span><h3>Your lecture transcript</h3></div><span className="tiny-tag">EDITABLE</span></div><textarea className="source-area" value={transcript} onChange={e=>setTranscript(e.target.value)} placeholder="Paste your lecture transcript here, or record a new lecture..."/><div className="source-foot"><span>{transcript.trim().split(/\s+/).filter(Boolean).length} words</span><span>Language-aware AI</span></div><button className="primary-btn full" disabled={busy || !transcript.trim()} onClick={onGenerate}>{busy ? <><span className="spinner"/> Working on it...</> : <><Sparkles size={17}/>{questions ? 'Generate questions' : 'Generate with AI'}</>}</button><p className="hint"><ShieldCheck size={14}/> Your content is processed through your connected AI backend.</p></div><div className="panel glass output-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR STUDY MATERIAL</span><h3>{questions ? 'Question set' : 'AI-generated content'}</h3></div><button className="icon-btn" onClick={onDownload} title="Download text"><UploadCloud size={17}/></button></div>{output ? <><pre className="ai-output">{output}</pre><button className="secondary-btn" onClick={onDownload}>Download content</button></> : <div className="empty-output"><div className="empty-orb"><WandSparkles size={27}/></div><b>Your next study breakthrough starts here.</b><p>Add lecture content and let ClassMind turn it into something you can learn from.</p><div className="output-skeleton"><i/><i/><i/></div></div>}</div></div></section>
}

export default App
