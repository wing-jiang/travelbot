import { useState } from 'react';
import { Button, Textarea } from 'tdesign-react';
import { StarFilledIcon, StarIcon } from 'tdesign-icons-react';

interface RatingWidgetProps {
  sessionId: string;
  onRated: (rating: number, comment: string) => void;
  locale?: 'zh' | 'en';
}

const i18n = {
  zh: {
    title: '本次服务怎么样？给个评价吧',
    placeholder: '说点什么吧（可选）...',
    submit: '提交评价',
    thanks: '感谢您的评价！',
    thanksDesc: '您的反馈帮助我们提供更好的文旅客服',
    labels: ['', '不满意', '一般', '还行', '满意', '非常满意'],
  },
  en: {
    title: 'How was this session? Rate us',
    placeholder: 'Leave a comment (optional)...',
    submit: 'Submit Rating',
    thanks: 'Thank you for your feedback!',
    thanksDesc: 'Your feedback helps us improve our CS service',
    labels: ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'],
  },
};

export function RatingWidget({ sessionId, onRated, locale = 'zh' }: RatingWidgetProps) {
  const t = i18n[locale];
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) return;
    setSubmitting(true);
    try {
      await fetch(`/api/sessions/${sessionId}/rate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment })
      });
      setSubmitted(true);
      onRated(rating, comment);
    } catch (e) { console.error(e); }
    setSubmitting(false);
  };

  if (submitted) {
    return (
      <div className="animate-fade-in jn-card-red" style={{ padding: '16px', textAlign: 'center', borderRadius: '10px' }}>
        <div style={{ fontSize: '26px', marginBottom: '6px' }}>📿</div>
        <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--jn-red)', marginBottom: '4px' }}>
          {t.thanks}
        </div>
        <div style={{ fontSize: '12px', color: 'var(--jn-text-secondary)' }}>
          {t.thanksDesc}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up jn-card" style={{ padding: '16px' }}>
      <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--jn-text)', marginBottom: '10px', textAlign: 'center' }}>
        {t.title}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginBottom: '10px' }}>
        {[1, 2, 3, 4, 5].map(star => (
          <span
            key={star}
            className="jn-star"
            style={{
              color: star <= (hoverRating || rating) ? 'var(--jn-gold)' : '#DDD',
              touchAction: 'manipulation',
            }}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            onClick={() => setRating(star)}
          >
            {star <= (hoverRating || rating)
              ? <StarFilledIcon size="24px" />
              : <StarIcon size="24px" />}
          </span>
        ))}
      </div>
      {rating > 0 && (
        <div className="animate-fade-in">
          <Textarea
            value={comment} onChange={(val) => setComment(val as string)}
            placeholder={t.placeholder}
            autosize={{ minRows: 2, maxRows: 3 }}
            style={{ marginBottom: '10px', borderRadius: '8px' }}
          />
          <Button
            block
            loading={submitting}
            onClick={handleSubmit}
            style={{
              backgroundColor: 'var(--jn-red)', color: 'white',
              border: '1px solid var(--jn-red)', borderRadius: '8px', fontWeight: 600,
              minHeight: '44px', // 触摸友好
            }}
          >
            {t.submit}
          </Button>
        </div>
      )}
      <div style={{ textAlign: 'center', marginTop: '4px' }}>
        <span style={{ fontSize: '11px', color: 'var(--jn-text-light)' }}>
          {t.labels[rating]}
        </span>
      </div>
    </div>
  );
}
