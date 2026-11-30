import React from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import Button from './Button.jsx';
import Card from './Card.jsx';
import DataTag from './DataTag.jsx';

export function EmptyState({
  icon: Icon = Sparkles,
  title = 'No Data Available',
  description = 'No matching items or records found for this view.',
  featureTag,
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
        className="max-w-md w-full text-center flex flex-col items-center p-8 md:p-10 border-white/10"
      >
        {/* Custom Refined Geometric Composition */}
        <div className="relative mb-5 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-[#09120D] border border-[#2BD48D]/25 flex items-center justify-center text-[#2BD48D] shadow-[0_0_24px_rgba(43,212,141,0.1)]">
            <Icon className="w-7 h-7" strokeWidth={1.5} />
          </div>
        </div>

        {featureTag && (
          <div className="mb-2.5">
            <DataTag type="sample" label={featureTag} />
          </div>
        )}

        {/* Serif Title */}
        <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#EDEFE9] mb-2 tracking-tight">
          {title}
        </h3>

        <p className="text-sm text-[#9AA59E] mb-6 max-w-sm leading-relaxed">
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
