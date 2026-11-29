import './App.css'
import { useEffect, useState } from 'react'
import { checkBackend } from './services/api'
import Chat from './components/Chat'

function App() {
  const [backendStatus, setBackendStatus] = useState('Checking...')
  const [activePage, setActivePage] = useState('Dashboard')
  const [chatId, setChatId] = useState(Date.now().toString())
  
  const [chatHistory, setChatHistory] = useState({
    'AI Chat': [],
    'Research': [],
    'AI Writer': [],
    'Documents': [],
    'Coding Assistant': [],
    'Image Generator': []
  })

  useEffect(() => {
    const saved = localStorage.getItem('aether_all_chats')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          const newFormat = {
            'AI Chat': parsed,
            'Research': [],
            'AI Writer': [],
            'Documents': [],
            'Coding Assistant': [],
            'Image Generator': []
          }
          setChatHistory(newFormat)
          localStorage.setItem('aether_all_chats', JSON.stringify(newFormat))
        } else {
          setChatHistory(parsed)
        }
      } catch (e) {
        console.error("Error loading chat history:", e)
      }
    }
  }, [])

  useEffect(() => {
    checkBackend()
      .then((data) => {
        setBackendStatus(data.message)
      })
      .catch(() => {
        setBackendStatus('Backend connection failed')
      })
  }, [])

  const startNewChat = () => {
    const newId = `${activePage}_${Date.now()}`
    setChatId(newId)
    
    setChatHistory((prev) => {
      const updated = {
        ...prev,
        [activePage]: [...(prev[activePage] || []), newId]
      }
      localStorage.setItem('aether_all_chats', JSON.stringify(updated))
      return updated
    })
  }

  const openChat = (id, tool) => {
    setChatId(id)
    setActivePage(tool)
  }

  // Chat delete function (window.confirm ke baghair)
  const deleteChat = (idToDelete, toolName) => {
    setChatHistory((prev) => {
      const updated = {
        ...prev,
        [toolName]: (prev[toolName] || []).filter((id) => id !== idToDelete)
      }
      localStorage.setItem('aether_all_chats', JSON.stringify(updated))
      return updated
    })

    localStorage.removeItem(`aether_chat_${idToDelete}`)

    if (chatId === idToDelete) {
      const newId = `${toolName}_${Date.now()}`
      setChatId(newId)
      setTimeout(() => {
        setChatHistory((prev) => {
          const updated = {
            ...prev,
            [toolName]: [...(prev[toolName] || []), newId]
          }
          localStorage.setItem('aether_all_chats', JSON.stringify(updated))
          return updated
        })
      }, 100)
    }
  }

  const tools = [
    { id: 'AI Chat', icon: '💬', title: 'AI Chat', description: 'Chat with AI and get instant answers.', color: 'purple' },
    { id: 'Research', icon: '🔍', title: 'AI Research', description: 'Research topics and explore information.', color: 'blue' },
    { id: 'AI Writer', icon: '✍️', title: 'AI Writer', description: 'Create articles, emails and content.', color: 'green' },
    { id: 'Documents', icon: '📄', title: 'PDF Analyzer', description: 'Upload and analyze your documents.', color: 'orange' },
    { id: 'Coding Assistant', icon: '💻', title: 'AI Coding', description: 'Generate, explain and debug code.', color: 'pink' },
    { id: 'Image Generator', icon: '🎨', title: 'AI Images', description: 'Create images from text prompts.', color: 'cyan' }
  ]

  const handlePageChange = (pageId) => {
    setActivePage(pageId)
    const newId = `${pageId}_${Date.now()}`
    setChatId(newId)
    setChatHistory((prev) => {
      const updated = {
        ...prev,
        [pageId]: [...(prev[pageId] || []), newId]
      }
      localStorage.setItem('aether_all_chats', JSON.stringify(updated))
      return updated
    })
  }

  const currentToolChats = chatHistory[activePage] || []

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">✦</span>
          <h2>AETHER<span>AI</span></h2>
        </div>

        <p className="menu-label">WORKSPACE</p>

        <nav>
          <a
            className={`nav-item ${activePage === 'Dashboard' ? 'active' : ''}`}
            onClick={() => handlePageChange('Dashboard')}
          >
            ▦ Dashboard
          </a>
          <a
            className={`nav-item ${activePage === 'AI Chat' ? 'active' : ''}`}
            onClick={() => handlePageChange('AI Chat')}
          >
            ◉ AI Chat
          </a>
          <a
            className={`nav-item ${activePage === 'Research' ? 'active' : ''}`}
            onClick={() => handlePageChange('Research')}
          >
            ⌕ Research
          </a>
          <a
            className={`nav-item ${activePage === 'AI Writer' ? 'active' : ''}`}
            onClick={() => handlePageChange('AI Writer')}
          >
            ✎ AI Writer
          </a>
          <a
            className={`nav-item ${activePage === 'Documents' ? 'active' : ''}`}
            onClick={() => handlePageChange('Documents')}
          >
            ▤ Documents
          </a>
          <a
            className={`nav-item ${activePage === 'Coding Assistant' ? 'active' : ''}`}
            onClick={() => handlePageChange('Coding Assistant')}
          >
            ⌘ Coding Assistant
          </a>
          <a
            className={`nav-item ${activePage === 'Image Generator' ? 'active' : ''}`}
            onClick={() => handlePageChange('Image Generator')}
          >
            ◇ Image Generator
          </a>
        </nav>

        {activePage !== 'Dashboard' && currentToolChats.length > 0 && (
          <div style={{ marginTop: '20px' }}>
            <p className="menu-label">RECENT CHATS</p>
            <nav>
              {currentToolChats.slice(-5).reverse().map((id, index) => (
                <div
                  key={id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: chatId === id ? 'rgba(255,255,255,0.1)' : 'transparent',
                    marginBottom: '2px'
                  }}
                >
                  <a
                    onClick={() => openChat(id, activePage)}
                    style={{ 
                      fontSize: '12px', 
                      flex: 1, 
                      cursor: 'pointer',
                      color: chatId === id ? '#fff' : '#aaa'
                    }}
                  >
                    💬 Chat {index + 1}
                  </a>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteChat(id, activePage);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#ff6b6b',
                      cursor: 'pointer',
                      fontSize: '14px',
                      padding: '0 4px'
                    }}
                    title="Delete chat"
                  >
                    🗑
                  </button>
                </div>
              ))}
            </nav>
          </div>
        )}

        <div className="sidebar-bottom">
          <a className="nav-item">⚙ Settings</a>
          <div className="profile">
            <div className="avatar">ZA</div>
            <div>
              <strong>My Workspace</strong>
              <small>Personal Account</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <span>Workspace / {activePage}</span>
          <button className="upgrade-btn">✦ Upgrade Plan</button>
        </header>

        {activePage !== 'Dashboard' ? (
          <Chat 
            tool={activePage} 
            chatId={chatId} 
            onNewChat={startNewChat} 
          />
        ) : (
          <>
            <section className="welcome">
              <div className="connection-status">
                <span className="status-dot"></span>
                {backendStatus}
              </div>
              <span className="eyebrow">YOUR AI WORKSPACE</span>
              <h1>
                Welcome to <span>AETHER AI</span>
              </h1>
              <p>
                Your intelligent workspace for thinking,
                researching and creating.
              </p>
            </section>

            <section className="quick-section">
              <div className="section-heading">
                <div>
                  <h2>Explore AI Tools</h2>
                  <p>Choose a tool to get started.</p>
                </div>
                <span className="tool-count">06 TOOLS</span>
              </div>
              <div className="tools-grid">
                {tools.map((tool, index) => (
                  <div
                    className="tool-card"
                    key={index}
                    onClick={() => handlePageChange(tool.id)}
                  >
                    <div className={`tool-icon ${tool.color}`}>
                      {tool.icon}
                    </div>
                    <h3>{tool.title}</h3>
                    <p>{tool.description}</p>
                    <span className="card-arrow">Explore →</span>
                  </div>
                ))}
              </div>
            </section>

            <footer>
              © 2026 AETHER AI. All rights reserved.
            </footer>
          </>
        )}
      </main>
    </div>
  )
}

export default App