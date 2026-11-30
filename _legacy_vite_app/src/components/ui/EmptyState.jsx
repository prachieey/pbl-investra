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
        className="max-w-md w-full text-center flex flex-col items-center p-8 md:p-10 border-white/[0.08]"
      >
        {/* Cobalt-stroked icon container with Acid Lime accent point */}
        <div className="relative mb-5 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-[#080B12] border border-[#3C7BEA]/35 flex items-center justify-center text-[#6C9CF5] shadow-[0_0_24px_rgba(21,88,201,0.22)] relative">
            <Icon className="w-7 h-7" strokeWidth={1.5} />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#d4ff24] ring-4 ring-[#080B12]" />
          </div>
        </div>

        {featureTag && (
          <div className="mb-2.5">
            <DataTag type="sample" label={featureTag} />
          </div>
        )}

        {/* Serif Title */}
        <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#F2F5FB] mb-2 tracking-tight">
          {title}
        </h3>

        <p className="text-sm text-[#A3ADC2] mb-6 max-w-sm leading-relaxed">
          {description}
        </p>

        {action !== undefined ? (
          action
        ) : onAction ? (
          <Button onClick={onAction} variant="secondary" size="md">
            {actionText}
          </Button>
        ) : (
          <Button to={actionTo} variant="secondary" size="md" icon={ArrowLeft}>
            {actionText}
          </Button>
        )}
      </Card>
    </div>
  );
}

export default EmptyState;
