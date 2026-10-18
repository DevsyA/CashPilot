import { useContext } from 'react';
import { ConfirmDialogContext } from './ConfirmDialog';

export function useConfirm() {
  const context = useContext(ConfirmDialogContext);
  if (!context) {
    throw new Error('useConfirm must be used inside ConfirmDialogProvider');
  }
  return context.confirm;
}
