import { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Power, Sparkles, Clock, StickyNote, Plus, X, Check, Timer, Bell } from 'lucide-react';
import './App.css';

interface Message {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

interface Note {
  id: string;
  content: string;
  done: boolean;
  color: string;
  createdAt: string;
}

interface FocusTask {
  id: string;
  text: string;
  done: boolean;
}

const NOTE_COLORS = ['#fff', '#fef9c3', '#dcfce7', '#dbeafe', '#fce7f3', '#ede9fe'];

const FOCUS_PRESETS = [
  { label: '25 phút', value: 25, icon: '🍅' },
  { label: '45 phút', value: 45, icon: '⚡' },
  { label: '60 phút', value: 60, icon: '🎯' },
  { label: '90 phút', value: 90, icon: '🔥' },
];

function App() {
  const [activeTab, setActiveTab] = useState<'chat' | 'notes'>('chat');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isFocusActive, setIsFocusActive] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const apiKey = 'AIzaSyD4PkneZ_2tyOSYSEwXO9e_0ydWKeA2MLY';
  const bottomRef = useRef<HTMLDivElement>(null);

  // Focus Timer state
  const [showFocusModal, setShowFocusModal] = useState(false);
  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [customMinutes, setCustomMinutes] = useState('');
  const [focusTasks, setFocusTasks] = useState<FocusTask[]>([]);
  const [newTaskText, setNewTaskText] = useState('');
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerInterval, setTimerInterval] = useState<ReturnType<typeof setInterval> | null>(null);

  // Notes state
  const [notes, setNotes] = useState<Note[]>([]);
  const [showNewNote, setShowNewNote] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  const [newNoteColor, setNewNoteColor] = useState('#fff');

  useEffect(() => {
    if ((window as any).electronAPI) {
      (window as any).electronAPI.startFocus();
      setIsFocusActive(true);
      (window as any).electronAPI.onBlockerAlert((data: any) => {
        const aiMsg: Message = {
          id: Date.now().toString(),
          role: 'ai',
          text: `🚫 Tôi thấy bạn đang xem video giải trí **"${data.title}"**, nên tôi đã đóng nó lại để bạn tập trung làm việc nhé!`
        };
        setMessages(prev => [...prev, aiMsg]);
      });
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Timer countdown
  useEffect(() => {
    if (timeLeft <= 0 && timerInterval) {
      clearInterval(timerInterval);
      setTimerInterval(null);
      setIsFocusActive(false);
      if ((window as any).electronAPI) (window as any).electronAPI.stopFocus();
      const doneMsg: Message = {
        id: Date.now().toString(),
        role: 'ai',
        text: `🎉 Tuyệt vời! Phiên tập trung đã kết thúc. Bạn đã làm việc rất tốt! Hãy nghỉ ngơi 5 phút nhé.`
      };
      setMessages(prev => [...prev, doneMsg]);
      setActiveTab('chat');
    }
  }, [timeLeft, timerInterval]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleStartFocus = () => {
    const mins = customMinutes ? parseInt(customMinutes) : selectedMinutes;
    if (!mins || mins <= 0) return;

    setShowFocusModal(false);
    setTimeLeft(mins * 60);
    setIsFocusActive(true);

    if ((window as any).electronAPI) (window as any).electronAPI.startFocus();

    const interval = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);
    setTimerInterval(interval);

    const taskList = focusTasks.map((t, i) => `${i + 1}. ${t.text}`).join('\n');
    const startMsg: Message = {
      id: Date.now().toString(),
      role: 'ai',
      text: `⏱️ Bắt đầu phiên tập trung **${mins} phút**!\n\n${taskList ? `📋 Nhiệm vụ của bạn:\n${taskList}` : 'Chúc bạn làm việc hiệu quả!'}\n\nTôi sẽ chặn các nội dung giải trí. Hãy tập trung nào! 💪`
    };
    setMessages(prev => [...prev, startMsg]);
    setActiveTab('chat');
  };

  const handleToggleFocus = () => {
    if (isFocusActive) {
      if (timerInterval) {
        clearInterval(timerInterval);
        setTimerInterval(null);
        setTimeLeft(0);
      }
      if ((window as any).electronAPI) (window as any).electronAPI.stopFocus();
      setIsFocusActive(false);
      setMessages(prev => [...prev, {
        id: Date.now().toString(), role: 'ai',
        text: '⏸️ Đã tắt chế độ tập trung. Các ứng dụng giải trí đã được mở khóa.'
      }]);
    } else {
      setShowFocusModal(true);
    }
  };

  const addFocusTask = () => {
    if (!newTaskText.trim()) return;
    setFocusTasks(prev => [...prev, { id: Date.now().toString(), text: newTaskText, done: false }]);
    setNewTaskText('');
  };

  const handleSend = async () => {
    if (!inputValue.trim()) return;
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: inputValue };
    const currentMessages = [...messages, userMsg];
    setMessages(currentMessages);
    setInputValue('');
    setIsThinking(true);
    if ((window as any).electronAPI) {
      try {
        const responseText = await (window as any).electronAPI.chatWithAI(inputValue, apiKey, messages);
        setMessages([...currentMessages, { id: Date.now().toString(), role: 'ai', text: responseText }]);
      } catch (error) {
        setMessages([...currentMessages, { id: Date.now().toString(), role: 'ai', text: 'Lỗi hệ thống: ' + String(error) }]);
      }
    }
    setIsThinking(false);
  };

  const handleDevExit = () => {
    if (confirm('Developer Exit: Thoát khỏi ứng dụng?')) {
      if (timerInterval) clearInterval(timerInterval);
      if ((window as any).electronAPI) (window as any).electronAPI.exitApp();
    }
  };

  const addNote = () => {
    if (!newNoteText.trim()) return;
    setNotes(prev => [{
      id: Date.now().toString(),
      content: newNoteText,
      done: false,
      color: newNoteColor,
      createdAt: new Date().toLocaleDateString('vi-VN')
    }, ...prev]);
    setNewNoteText('');
    setNewNoteColor('#fff');
    setShowNewNote(false);
  };

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <Sparkles color="var(--md-sys-color-primary)" />
          <span>Work Assistant</span>
        </div>

        <nav className="sidebar-nav">
          <button className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('chat')}>
            <Bot size={20} /> <span>AI Chat</span>
          </button>
          <button className={`nav-item ${activeTab === 'notes' ? 'active' : ''}`} onClick={() => setActiveTab('notes')}>
            <StickyNote size={20} /> <span>Ghi chú</span>
            {notes.length > 0 && <span className="nav-badge">{notes.length}</span>}
          </button>
        </nav>

        {/* Focus timer display in sidebar */}
        {timeLeft > 0 && (
          <div className="timer-widget">
            <Timer size={16} color="var(--md-sys-color-primary)" />
            <span className="timer-display">{formatTime(timeLeft)}</span>
            <span className="timer-label">còn lại</span>
          </div>
        )}

        <div style={{ flex: 1 }} />

        <button className="dev-exit-btn" onClick={handleDevExit}>
          <Power size={20} /><span>Dev Exit</span>
        </button>
      </aside>

      {/* Main Area */}
      <main className="main-area">
        {/* Focus toggle button top-right */}
        <button
          className={`status-bar ${isFocusActive ? 'active' : 'inactive'}`}
          onClick={handleToggleFocus}
        >
          <div className="status-dot" />
          {isFocusActive ? (timeLeft > 0 ? `${formatTime(timeLeft)} tập trung` : 'Focus ON') : 'Bắt đầu tập trung'}
        </button>

        {/* CHAT TAB */}
        {activeTab === 'chat' && (
          <div className="chat-container">
            {messages.length === 0 ? (
              <div className="welcome-screen">
                <h1 className="welcome-logo">Focus AI</h1>
                <p className="welcome-text">
                  Xin chào! Nhấn <strong>"Bắt đầu tập trung"</strong> để thiết lập phiên làm việc.<br />
                  Tôi sẽ chặn nội dung giải trí và hỗ trợ bạn trong suốt quá trình.
                </p>
              </div>
            ) : (
              <div className="chat-history">
                {messages.map(msg => (
                  <div key={msg.id} className={`message ${msg.role}`}>
                    <div className={`avatar ${msg.role}`}>
                      {msg.role === 'ai' ? <Bot size={20} /> : <User size={20} />}
                    </div>
                    <div className="message-bubble" style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                  </div>
                ))}
                {isThinking && (
                  <div className="message ai">
                    <div className="avatar ai"><Bot size={20} /></div>
                    <div className="message-bubble thinking">
                      <span /><span /><span />
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}
            <div className="input-area">
              <div className="input-wrapper">
                <textarea
                  className="chat-input"
                  placeholder="Hỏi AI hoặc yêu cầu hỗ trợ công việc..."
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  rows={1}
                />
                <button className="send-btn" onClick={handleSend} disabled={!inputValue.trim()}>
                  <Send size={20} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* NOTES TAB */}
        {activeTab === 'notes' && (
          <div className="notes-container">
            <div className="notes-header">
              <h2>Ghi chú</h2>
              <button className="add-note-btn" onClick={() => setShowNewNote(true)}>
                <Plus size={20} /> Thêm ghi chú
              </button>
            </div>

            {/* New Note Composer */}
            {showNewNote && (
              <div className="note-composer" style={{ background: newNoteColor }}>
                <textarea
                  className="note-composer-input"
                  placeholder="Ghi chú nội dung..."
                  value={newNoteText}
                  onChange={e => setNewNoteText(e.target.value)}
                  autoFocus
                  rows={3}
                />
                <div className="note-composer-footer">
                  <div className="color-picker">
                    {NOTE_COLORS.map(c => (
                      <button
                        key={c}
                        className={`color-dot ${newNoteColor === c ? 'selected' : ''}`}
                        style={{ background: c === '#fff' ? '#e8eaed' : c }}
                        onClick={() => setNewNoteColor(c)}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="note-cancel-btn" onClick={() => { setShowNewNote(false); setNewNoteText(''); }}>Hủy</button>
                    <button className="note-save-btn" onClick={addNote}>Lưu</button>
                  </div>
                </div>
              </div>
            )}

            {notes.length === 0 && !showNewNote ? (
              <div className="notes-empty">
                <StickyNote size={48} color="#ccc" />
                <p>Chưa có ghi chú nào. Nhấn "Thêm ghi chú" để bắt đầu!</p>
              </div>
            ) : (
              <div className="notes-grid">
                {notes.map(note => (
                  <div key={note.id} className={`note-card ${note.done ? 'done' : ''}`} style={{ background: note.color }}>
                    <button className="note-delete" onClick={() => setNotes(prev => prev.filter(n => n.id !== note.id))}>
                      <X size={16} />
                    </button>
                    <p className="note-content">{note.content}</p>
                    <div className="note-footer">
                      <span className="note-date">{note.createdAt}</span>
                      <button className="note-check" onClick={() => setNotes(prev => prev.map(n => n.id === note.id ? { ...n, done: !n.done } : n))}>
                        <Check size={14} /> {note.done ? 'Hoàn thành' : 'Đánh dấu'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* FOCUS MODAL */}
      {showFocusModal && (
        <div className="modal-overlay" onClick={() => setShowFocusModal(false)}>
          <div className="focus-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <Clock size={24} color="var(--md-sys-color-primary)" />
              <h2>Thiết lập phiên tập trung</h2>
              <button className="modal-close" onClick={() => setShowFocusModal(false)}><X size={20} /></button>
            </div>

            <p className="modal-subtitle">Chọn thời gian tập trung của bạn</p>

            <div className="time-presets">
              {FOCUS_PRESETS.map(p => (
                <button
                  key={p.value}
                  className={`preset-btn ${selectedMinutes === p.value && !customMinutes ? 'selected' : ''}`}
                  onClick={() => { setSelectedMinutes(p.value); setCustomMinutes(''); }}
                >
                  <span className="preset-icon">{p.icon}</span>
                  <span className="preset-label">{p.label}</span>
                </button>
              ))}
            </div>

            <div className="custom-time">
              <input
                type="number"
                placeholder="Hoặc nhập số phút tùy chỉnh..."
                value={customMinutes}
                onChange={e => setCustomMinutes(e.target.value)}
                min={1} max={240}
                className="custom-time-input"
              />
            </div>

            <div className="modal-section">
              <div className="modal-section-header">
                <Bell size={16} /><span>Nhiệm vụ cần làm</span>
              </div>
              <div className="task-input-row">
                <input
                  className="task-input"
                  placeholder="Thêm việc cần làm..."
                  value={newTaskText}
                  onChange={e => setNewTaskText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') addFocusTask(); }}
                />
                <button className="task-add-btn" onClick={addFocusTask}><Plus size={18} /></button>
              </div>
              <ul className="task-list">
                {focusTasks.map(task => (
                  <li key={task.id} className="task-item">
                    <span>📌 {task.text}</span>
                    <button onClick={() => setFocusTasks(prev => prev.filter(t => t.id !== task.id))}><X size={14} /></button>
                  </li>
                ))}
              </ul>
            </div>

            <button className="start-focus-btn" onClick={handleStartFocus}>
              <Timer size={20} />
              Bắt đầu {customMinutes ? customMinutes : selectedMinutes} phút tập trung
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
