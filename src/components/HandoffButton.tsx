import { useState } from 'react';
import { Button } from 'tdesign-react';
import { UserAddIcon } from 'tdesign-icons-react';

interface HandoffButtonProps {
  sessionId: string;
  reason?: string;
  onHandoff: () => void;
}

export function HandoffButton({ sessionId, reason, onHandoff }: HandoffButtonProps) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleHandoff = async () => {
    setLoading(true);
    try {
      await fetch(`/api/sessions/${sessionId}/handoff`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason || '用户请求转人工处理' })
      });
      setDone(true);
      onHandoff();
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  if (done) {
    return (
      <div className="animate-fade-in jn-card-red" style={{ padding: '14px 16px', textAlign: 'center', borderRadius: '10px' }}>
        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--jn-red)' }}>✅ 已转人工处理</div>
        <div style={{ fontSize: '12px', color: 'var(--jn-text-secondary)', marginTop: '4px' }}>
          客服人员将尽快与您联系
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up jn-card-gold" style={{ padding: '14px 16px', borderRadius: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--jn-text)' }}>
            需要转人工服务？
          </div>
          <div style={{ fontSize: '12px', color: 'var(--jn-text-secondary)', marginTop: '2px' }}>
            {reason || 'AI 无法完全解决，是否转接人工客服？'}
          </div>
        </div>
        <Button
          loading={loading} onClick={handleHandoff} icon={<UserAddIcon />}
          style={{
            backgroundColor: 'var(--jn-red)', color: 'white',
            border: '1px solid var(--jn-red)', borderRadius: '8px',
            fontWeight: 600, whiteSpace: 'nowrap',
          }}
        >
          转人工
        </Button>
      </div>
    </div>
  );
}
