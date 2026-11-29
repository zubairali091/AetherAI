import { useState, useEffect } from "react";
import { sendChatMessage } from "../services/api";

const TOOL_DETAILS = {
  'AI Chat': { title: 'AETHER AI Chat', subtitle: 'Your intelligent AI assistant' },
  'Research': { title: 'AETHER AI Research', subtitle: 'Explore topics in depth' },
  'AI Writer': { title: 'AETHER AI Writer', subtitle: 'Create professional content' },
  'Documents': { title: 'AETHER AI Documents', subtitle: 'Analyze and summarize documents' },
  'Coding Assistant': { title: 'AETHER AI Coding', subtitle: 'Generate and debug code' },
  'Image Generator': { title: 'AETHER AI Images', subtitle: 'Design creative image prompts' },
}

const TOOL_WELCOME = {
  'AI Chat': { 
    question: 'How can I help you today?', 
    subtitle: 'Ask anything, brainstorm ideas, or get instant answers.',
    suggestions: ['Explain quantum computing in simple terms', 'Give me 5 ideas for a startup', 'Write a short story about a robot']
  },
  'Research': { 
    question: 'What topic do you want to research?', 
    subtitle: 'I will provide detailed facts, context, and key points.',
    suggestions: ['History of Artificial Intelligence', 'Effects of climate change', 'Future of space travel']
  },
  'AI Writer': { 
    question: 'What do you want to write today?', 
    subtitle: 'Choose a template or write your own prompt.',
    suggestions: ['Write a blog post about Artificial Intelligence', 'Write a professional email', 'Create a social media caption']
  },
  'Documents': { 
    question: 'What document do you want to analyze?', 
    subtitle: 'Paste text or ask about document analysis.',
    suggestions: ['Summarize this text', 'Extract key points', 'Explain this document in simple words']
  },
  'Coding Assistant': { 
    question: 'What code help do you need?', 
    subtitle: 'Generate, debug, or explain code.',
    suggestions: ['Fix this Python bug', 'Explain this JavaScript code', 'Write a React component', 'Write a SQL query']
  },
  'Image Generator': { 
    question: 'Describe the image you want to create.', 
    subtitle: 'I will create detailed prompts for AI image tools.',
    suggestions: ['A futuristic city at night', 'A cat wearing a spacesuit', 'A peaceful mountain landscape']
  },
};

function Chat({ tool = 'AI Chat', chatId, onNewChat }) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(`aether_chat_${chatId}`);
    setMessages(saved ? JSON.parse(saved) : []);
  }, [chatId]);

  useEffect(() => {
    if (chatId && messages.length > 0) {
      localStorage.setItem(`aether_chat_${chatId}`, JSON.stringify(messages));
    }
  }, [messages, chatId]);

  const getToolId = () => {
    const map = {
      'AI Chat': 'chat',
      'Research': 'research',
      'AI Writer': 'writer',
      'Documents': 'documents',
      'Coding Assistant': 'coding',
      'Image Generator': 'images'
    }
    return map[tool] || 'chat'
  }

  const handleSend = async () => {
    if (!message.trim() || loading) return;

    const userMessage = message.trim();

    let finalMessage = userMessage;
    if (tool === 'Coding Assistant') {
      finalMessage = `Please provide clean, working code with explanations. Here is my request: ${userMessage}`;
    }

    setMessages((prev) => [...prev, { role: "user", text: userMessage }]);
    setMessage("");
    setLoading(true);

    try {
      const data = await sendChatMessage(finalMessage, getToolId());
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.reply },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Sorry! Something went wrong. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (loading) return;

    const lastUserMessage = [...messages].reverse().find((msg) => msg.role === "user");
    if (!lastUserMessage) return;

    setMessages((prev) => {
      const newMessages = [...prev];
      for (let i = newMessages.length - 1; i >= 0; i--) {
        if (newMessages[i].role === "ai") {
          newMessages.splice(i, 1);
          break;
        }
      }
      return newMessages;
    });

    setLoading(true);

    try {
      const data = await sendChatMessage(lastUserMessage.text, getToolId());
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: data.reply },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Sorry! Something went wrong. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      alert("Copied to clipboard! ✅");
    }).catch(() => {
      alert("Copy failed. Please try manually.");
    });
  };

  const handleExport = () => {
    if (messages.length === 0) {
      alert("No messages to export.");
      return;
    }

    const chatText = messages
      .map((msg) => `${msg.role === "user" ? "You" : "AETHER AI"}: ${msg.text}`)
      .join("\n\n");

    const blob = new Blob([chatText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aether-chat-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const details = TOOL_DETAILS[tool] || TOOL_DETAILS['AI Chat'];
  const welcome = TOOL_WELCOME[tool] || TOOL_WELCOME['AI Chat'];

  // Tool ke hisaab se class name banayein
  const toolClass = tool.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className={`chat-page ${toolClass}-style`}>
      <div className="chat-header">
        <div>
          <h2>{details.title}</h2>
          <p>{details.subtitle}</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={handleExport}
            disabled={messages.length === 0}
            style={{ 
              background: 'transparent', 
              border: '1px solid #555', 
              color: messages.length === 0 ? '#555' : '#aaa', 
              padding: '6px 12px', 
              borderRadius: '6px', 
              cursor: messages.length === 0 ? 'not-allowed' : 'pointer',
              fontSize: '13px'
            }}
          >
            ⬇ Export
          </button>
          <button 
            onClick={onNewChat}
            style={{ 
              background: 'transparent', 
              border: '1px solid #555', 
              color: '#aaa', 
              padding: '6px 12px', 
              borderRadius: '6px', 
              cursor: 'pointer',
              fontSize: '13px'
            }}
          >
            ＋ New Chat
          </button>
        </div>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-welcome">
            <h2>{welcome.question}</h2>
            <p>{welcome.subtitle}</p>
            
            <div style={{ 
              display: 'flex', 
              flexWrap: 'wrap', 
              gap: '8px', 
              justifyContent: 'center', 
              marginTop: '20px' 
            }}>
              {welcome.suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => setMessage(suggestion)}
                  style={{
                    background: 'transparent',
                    border: '1px solid #555',
                    color: '#aaa',
                    padding: '6px 12px',
                    borderRadius: '20px',
                    cursor: 'pointer',
                    fontSize: '12px'
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((item, index) => (
          <div key={index} className={`chat-message ${item.role}`}>
            <strong>{item.role === "user" ? "You" : "AETHER AI"}</strong>
            
            {item.role === "ai" && item.text.includes('```') ? (
              <div>
                {item.text.split('```').map((part, i) => {
                  if (i % 2 === 1) {
                    const lines = part.split('\n');
                    const language = lines[0].trim();
                    const code = lines.slice(1).join('\n');
                    
                    return (
                      <div key={i} style={{ 
                        background: '#1e1e1e', 
                        borderRadius: '8px', 
                        padding: '12px', 
                        margin: '10px 0',
                        position: 'relative'
                      }}>
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          marginBottom: '8px'
                        }}>
                          <span style={{ color: '#888', fontSize: '11px' }}>{language || 'code'}</span>
                          <button
                            onClick={() => copyToClipboard(code)}
                            style={{
                              background: '#333',
                              border: 'none',
                              color: '#aaa',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '11px'
                            }}
                          >
                            📋 Copy Code
                          </button>
                        </div>
                        <pre style={{ 
                          margin: 0, 
                          color: '#d4d4d4', 
                          fontSize: '13px',
                          overflowX: 'auto',
                          fontFamily: 'monospace'
                        }}>
                          <code>{code}</code>
                        </pre>
                      </div>
                    );
                  }
                  return <span key={i}>{part}</span>;
                })}
              </div>
            ) : (
              <p>{item.text}</p>
            )}
            
            {item.role === "ai" && (
              <div style={{ marginTop: '8px', display: 'flex', gap: '10px' }}>
                <button
                  onClick={() => copyToClipboard(item.text)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#888',
                    cursor: 'pointer',
                    fontSize: '12px',
                    padding: '4px 8px'
                  }}
                >
                  📋 Copy
                </button>
                
                <button
                  onClick={handleRegenerate}
                  disabled={loading}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#888',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontSize: '12px',
                    padding: '4px 8px'
                  }}
                >
                  🔄 Regenerate
                </button>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="chat-message ai">
            <strong>AETHER AI</strong>
            <p>Thinking...</p>
          </div>
        )}
      </div>

      <div className="chat-input-area">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={`Message ${details.title}...`}
          rows="2"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />

        <button onClick={handleSend} disabled={loading || !message.trim()}>
          {loading ? "Sending..." : "Send"}
        </button>
      </div>
    </div>
  );
}

export default Chat;