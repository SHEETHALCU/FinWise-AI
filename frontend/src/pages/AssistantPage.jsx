import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, Plus, RotateCcw, Send, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { assistantApi, USE_MOCKS } from '../services/apiClient';

const SUGGESTED_PROMPTS = [
  'Which unused subscriptions should I cancel?',
  'How should I pay off my credit card debt?',
  'Check where my monthly budget is overspent',
];

function renderInlineFormatting(text, keyPrefix) {
  const tokens = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return <strong key={`${keyPrefix}-b-${idx}`}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return <code key={`${keyPrefix}-c-${idx}`}>{token.slice(1, -1)}</code>;
    }
    return <Fragment key={`${keyPrefix}-t-${idx}`}>{token}</Fragment>;
  });
}

export function FormattedMessage({ content }) {
  const lines = String(content || '').split(/\r?\n/);
  const blocks = [];
  let paragraphLines = [];
  let listItems = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paragraphLines });
      paragraphLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems });
      listItems = [];
    }
  };

  lines.forEach((rawLine) => {
    const headingMatch = /^\s*#{1,3}\s+(.*)$/.exec(rawLine);
    if (headingMatch) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', text: headingMatch[1] });
      return;
    }
    const bulletMatch = /^\s*[-*•]\s+(.*)$/.exec(rawLine);
    if (bulletMatch) {
      flushParagraph();
      listItems.push(bulletMatch[1]);
      return;
    }
    if (!rawLine.trim()) {
      flushParagraph();
      flushList();
      return;
    }
    flushList();
    paragraphLines.push(rawLine);
  });

  flushParagraph();
  flushList();

  return (
    <div className="assistant-markdown">
      {blocks.map((block, blockIdx) => {
        if (block.type === 'heading') {
          return (
            <p key={`h-${blockIdx}`} style={{ fontWeight: 700 }}>
              {renderInlineFormatting(block.text, `h-${blockIdx}`)}
            </p>
          );
        }

        if (block.type === 'list') {
          return (
            <ul key={`list-${blockIdx}`}>
              {block.items.map((item, itemIdx) => (
                <li key={`item-${blockIdx}-${itemIdx}`}>
                  {renderInlineFormatting(item, `li-${blockIdx}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`p-${blockIdx}`}>
            {block.lines.map((line, lineIdx) => (
              <Fragment key={`line-${blockIdx}-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderInlineFormatting(line, `p-${blockIdx}-${lineIdx}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export default function AssistantPage() {
  const { user, currency } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [sessionId, setSessionId] = useState('default');

  const sendingRef = useRef(false);
  const messagesEndRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadMessages = useCallback(async () => {
    setLoadingHistory(true);
    setLoadError('');
    try {
      const history = await assistantApi.getMessages('default', {
        userName: user?.name,
        currency,
      });
      if (mountedRef.current) {
        const loaded = history || [];
        setMessages((prev) => {
          if (prev.length === 0) return loaded;
          const loadedIds = new Set(loaded.map((m) => m.id));
          const extra = prev.filter((m) => !loadedIds.has(m.id));
          return [...loaded, ...extra];
        });
      }
    } catch (err) {
      if (mountedRef.current) {
        setLoadError(err?.message || 'Unable to load conversation history.');
      }
    } finally {
      if (mountedRef.current) {
        setLoadingHistory(false);
      }
    }
  }, [user?.name, currency]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, sending, sendError]);

  const submitPrompt = async (text, retryTargetId = null) => {
    const trimmed = text.trim();
    if (!trimmed || sendingRef.current) return;

    sendingRef.current = true;
    setSending(true);
    setSendError(null);

    const targetId = retryTargetId || `temp_${Date.now()}`;
    if (!retryTargetId) {
      const optimisticUser = {
        id: targetId,
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);
      setInput('');
    }

    try {
      const res = await assistantApi.sendMessage(trimmed, { currency, sessionId });
      if (!mountedRef.current) return;
      const nextSessionId =
        res?.assistantMessage?.sessionId || res?.userMessage?.sessionId;
      if (nextSessionId) {
        setSessionId(nextSessionId);
      }
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== targetId),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      if (!mountedRef.current) return;
      setSendError({
        message: err?.message || 'Unable to reach FinWise AI. Please try again.',
        prompt: trimmed,
        userMessageId: targetId,
      });
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) {
        setSending(false);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitPrompt(input);
  };

  const handleRetrySend = () => {
    if (!sendError) return;
    submitPrompt(sendError.prompt, sendError.userMessageId);
  };

  const handleNewChat = async () => {
    if (sendingRef.current) return;
    setSendError(null);
    setLoadError('');
    try {
      const created = await assistantApi.createSession('New chat');
      if (!mountedRef.current) return;
      if (created?.id) {
        setSessionId(created.id);
      }
      setMessages([]);
    } catch (err) {
      if (mountedRef.current) {
        setLoadError(err?.message || 'Unable to start a new chat session.');
      }
    }
  };

  return (
    <div className="card assistant-card">
      <div className="assistant-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--brand-ai-soft)',
              color: 'var(--brand-ai)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Bot size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 className="card-title">FinWise AI Coach</h2>
            <p className="card-subtitle">
              Personalized guidance proxied via <code>/api/v1/assistant/messages</code>
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleNewChat}
            disabled={sending || loadingHistory}
          >
            <Plus size={14} aria-hidden="true" />
            <span>New Chat</span>
          </button>
          <span className="badge badge-ai">
            <Sparkles size={12} aria-hidden="true" /> Context-Aware Mode
          </span>
        </div>
      </div>

      <div className="assistant-messages">
        {loadingHistory && (
          <div className="assistant-typing" role="status" aria-live="polite">
            Loading conversation history...
          </div>
        )}

        {loadError && (
          <div
            className="alert-banner alert-danger"
            role="alert"
            style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={18} aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={loadMessages}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!loadingHistory && !loadError && messages.length === 0 && (
          <div className="assistant-msg-row">
            <div className="assistant-avatar" aria-hidden="true">
              <Bot size={16} aria-hidden="true" />
            </div>
            <div className="assistant-bubble">
              <div className="assistant-markdown">
                <p>
                  {user?.name ? `Hi ${user.name}!` : 'Hi there!'} Ask me about your
                  transactions, budgets, subscriptions, debts, or savings goals and I will analyze
                  your live financial data.
                </p>
              </div>
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`assistant-msg-row ${isUser ? 'is-user' : ''}`}
            >
              <div className="assistant-avatar" aria-hidden="true">
                {isUser ? <User size={16} aria-hidden="true" /> : <Bot size={16} aria-hidden="true" />}
              </div>

              <div className="assistant-bubble">
                <FormattedMessage content={msg.content} />

                {Array.isArray(msg.highlights) && msg.highlights.length > 0 && (
                  <ul
                    style={{
                      margin: '10px 0 0',
                      paddingLeft: 18,
                      fontSize: 12,
                      color: isUser ? 'rgba(255, 255, 255, 0.9)' : 'var(--text-secondary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    {msg.highlights.map((h, idx) => (
                      <li key={`${msg.id}-hl-${idx}`}>
                        {renderInlineFormatting(h, `${msg.id}-hl-${idx}`)}
                      </li>
                    ))}
                  </ul>
                )}

                {!isUser && !USE_MOCKS && typeof msg.usedLlm === 'boolean' && (
                  <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-muted)' }}>
                    {msg.usedLlm
                      ? 'Generated by Gemini AI using your live account data'
                      : /unavailable/i.test(msg.content || '')
                      ? 'AI service unavailable — fallback notice'
                      : 'Verified financial analytics (LLM key not configured)'}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="assistant-msg-row" role="status" aria-live="polite">
            <div className="assistant-avatar" aria-hidden="true">
              <Bot size={16} aria-hidden="true" />
            </div>
            <div className="assistant-bubble">
              <div className="assistant-typing">
                <span className="typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>FinWise AI is analyzing your financial context...</span>
              </div>
            </div>
          </div>
        )}

        {sendError && (
          <div
            className="alert-banner alert-danger"
            role="alert"
            style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>Could not get AI response: {sendError.message}</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleRetrySend}
              disabled={sending}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="assistant-composer">
        <div className="assistant-prompts">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => submitPrompt(prompt)}
              disabled={sending}
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="assistant-input-form">
          <input
            className="input"
            placeholder="Ask about your subscriptions, spending trends, budgets, or debt..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            aria-label="Ask FinWise AI"
          />
          <button type="submit" className="btn btn-ai" disabled={sending || !input.trim()}>
            <Send size={15} aria-hidden="true" />
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
