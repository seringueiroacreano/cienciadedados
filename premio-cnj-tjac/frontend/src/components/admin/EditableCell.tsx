import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface EditableCellProps {
  value: string | number;
  onSave: (value: string | number) => void;
  type?: 'text' | 'number' | 'date' | 'select';
  options?: { value: string; label: string }[];
  disabled?: boolean;
  className?: string;
}

export function EditableCell({
  value,
  onSave,
  type = 'text',
  options = [],
  disabled = false,
  className,
}: EditableCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEditValue(String(value));
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    setIsEditing(false);
    const newValue = type === 'number' ? Number(editValue) : editValue;
    if (newValue !== value) {
      onSave(newValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setEditValue(String(value));
      setIsEditing(false);
    }
  };

  if (disabled) {
    return (
      <div className={cn('px-2 py-1.5 text-sm', className)}>
        {type === 'select' 
          ? options.find(o => o.value === value)?.label || value
          : value}
      </div>
    );
  }

  if (type === 'select') {
    return (
      <Select value={String(value)} onValueChange={(val) => onSave(val)}>
        <SelectTrigger className={cn('h-8 text-xs border-0 bg-transparent hover:bg-muted/50', className)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (isEditing) {
    return (
      <Input
        ref={inputRef}
        type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className={cn('h-8 text-xs', className)}
      />
    );
  }

  return (
    <div
      onClick={() => setIsEditing(true)}
      className={cn(
        'px-2 py-1.5 text-sm cursor-pointer hover:bg-muted/50 rounded min-h-[32px] flex items-center',
        className
      )}
    >
      {value || <span className="text-muted-foreground italic">Clique para editar</span>}
    </div>
  );
}
