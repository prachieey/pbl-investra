import React from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import Button from './Button.jsx';
import Card from './Card.jsx';
import DemoBadge from './DemoBadge.jsx';

export function EmptyState({
  icon: Icon = Sparkles,
  title = 'No Data Available',
  description = 'No matching items or records found for this view.',
  featureTag = 'Information',
  action,
  actionText = 'Return to Dashboard',
  actionTo = '/',
  onAction,
  className = '',
}) {
  return (
    <div className={`w-full py-12 md:py-20 flex items-center justify-center ${className}`}>
      <Card
        hoverable={false}
        className="max-w-md w-full text-center flex flex-col items-center p-8 md:p-10 border-emerald-500/20 shadow-investra-card"
      >
        <div className="relative mb-6">
          <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl" />
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-b from-[#16332A] to-[#0D1F1A] border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
            <Icon className="w-8 h-8" />
          </div>
        </div>

        <div className="mb-2">
          <DemoBadge text={featureTag} variant="amber" />
        </div>

        <h3 className="text-xl font-bold font-heading text-slate-100 mb-2">
          {title}
        </h3>

        <p className="text-sm text-slate-400 mb-6 max-w-sm leading-relaxed">
          {description}
        </p>

        {action !== undefined ? (
          action
        ) : onAction ? (
          <Button
            onClick={onAction}
            variant="secondary"
            size="md"
          >
            {actionText}
          </Button>
        ) : (
          <Button
            to={actionTo}
            variant="secondary"
            size="md"
            icon={ArrowLeft}
          >
            {actionText}
          </Button>
        )}
      </Card>
    </div>
  );
}

export default EmptyState;
