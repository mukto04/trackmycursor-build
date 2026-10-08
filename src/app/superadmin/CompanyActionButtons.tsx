'use client';

import React, { useState, useTransition } from 'react';
import { softDeleteCompany, restoreCompany, editCompany, recordManualPayment, extendTrial, toggleFreezeCompany } from './actions';
import { Button } from '@/components/ui/Button';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';

type CompanyActionModel = {
  id: string;
  name: string;
  paidSeats: number;
  endDate: Date | string | null;
  subscriptionStatus: string;
};

export default function CompanyActionButtons({ company }: { company: CompanyActionModel }) {
  const [isPending, startTransition] = useTransition();
  const [isEditModalOpen, setEditModalOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<'delete' | 'payment' | null>(null);
  
  // Calculate remaining days for the edit modal
  let initialRemainingDays = 30;
  if (company.endDate) {
    const diffTime = new Date(company.endDate).getTime() - Date.now();
    initialRemainingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (initialRemainingDays < 0) initialRemainingDays = 0;
  }
  
  const [editForm, setEditForm] = useState({
    name: company.name,
    employeeCount: String(company.paidSeats),
    validityDays: String(initialRemainingDays)
  });

  const isDeleted = company.subscriptionStatus === 'Deleted';
  const hasPendingPayment = company.subscriptionStatus === 'Payment Pending';

  const handleDelete = () => {
    setConfirmation('delete');
  };

  const confirmDelete = () => {
    setConfirmation(null);
    startTransition(async () => {
      await softDeleteCompany(company.id);
    });
  };

  const handleRestore = () => {
    startTransition(async () => {
      await restoreCompany(company.id);
    });
  };

  const handleManualPayment = () => {
    setConfirmation('payment');
  };

  const confirmManualPayment = () => {
    setConfirmation(null);
    startTransition(async () => {
      const result = await recordManualPayment, extendTrial, toggleFreezeCompany(company.id);
      if (!result.success) alert(result.error || 'Unable to record manual payment.');
    });
  };


  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const employeeCount = Number(editForm.employeeCount);
    const validityDays = Number(editForm.validityDays);
    if (!Number.isInteger(employeeCount) || employeeCount < 1 || !Number.isInteger(validityDays) || validityDays < 0) {
      alert('Enter a valid seat count and validity period.');
      return;
    }
    startTransition(async () => {
      await editCompany(company.id, editForm.name, employeeCount, validityDays);
      setEditModalOpen(false);
    });
  };

  const actionBtnStyle = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '1.2rem',
    opacity: isPending ? 0.5 : 0.8,
    transition: 'opacity 0.2s',
  };

  return (
    <>
      {isDeleted ? (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button 
            style={{...actionBtnStyle, fontSize: '1rem', background: '#3b82f6', color: 'white', padding: '0.25rem 0.5rem', borderRadius: '4px'}} 
            onClick={handleRestore} 
            disabled={isPending}
            title="Restore"
          >
            ↺ Restore
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {company.subscriptionStatus === "Frozen" && <button style={{ ...actionBtnStyle, fontSize: "0.75rem", background: "#ef4444", color: "white", padding: "0.35rem 0.55rem", borderRadius: "6px", fontWeight: 700 }} onClick={() => startTransition(async () => { await toggleFreezeCompany(company.id, false); })} disabled={isPending} title="Unfreeze this workspace">Unfreeze</button>} {company.subscriptionStatus === "Trialing" && <button style={{ ...actionBtnStyle, fontSize: "0.75rem", background: "#3b82f6", color: "white", padding: "0.35rem 0.55rem", borderRadius: "6px", fontWeight: 700 }} onClick={() => startTransition(async () => { await extendTrial(company.id, 7); })} disabled={isPending} title="Extend free trial by 7 days">+7d Trial</button>} {hasPendingPayment && <button style={{ ...actionBtnStyle, fontSize: '0.78rem', background: '#16a34a', color: 'white', padding: '0.4rem 0.55rem', borderRadius: '6px', fontWeight: 700 }} onClick={handleManualPayment} disabled={isPending} title="Record manual payment">Record Payment</button>}
          <button style={actionBtnStyle} onClick={() => setEditModalOpen(true)} disabled={isPending} title="Edit">
            ✏️
          </button>
          <button style={actionBtnStyle} onClick={handleDelete} disabled={isPending} title="Delete">
            🗑️
          </button>
        </div>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', 
          alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div style={{
            backgroundColor: '#111827', padding: '2rem', borderRadius: '16px', 
            width: '400px', border: '1px solid #1f2937', color: 'white'
          }}>
            <h3 style={{ marginTop: 0, marginBottom: '1.5rem', fontSize: '1.25rem' }}>Edit Company Details</h3>
            
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Company Name</label>
                <input 
                  type="text" 
                  value={editForm.name} 
                  onChange={e => setEditForm({...editForm, name: e.target.value})}
                  required
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #334155', backgroundColor: '#1e293b', color: '#f8fafc', outline: 'none' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Employee Count (Seats)</label>
                <input 
                  type="number" 
                  min="1"
                  value={editForm.employeeCount} 
                  onChange={e => setEditForm({...editForm, employeeCount: e.target.value})}
                  required
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #334155', backgroundColor: '#1e293b', color: '#f8fafc', outline: 'none' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', color: '#94a3b8', marginBottom: '0.5rem' }}>Remaining Validity (Days)</label>
                <input 
                  type="number" 
                  min="0"
                  value={editForm.validityDays} 
                  onChange={e => setEditForm({...editForm, validityDays: e.target.value})}
                  required
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #334155', backgroundColor: '#1e293b', color: '#f8fafc', outline: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button 
                  type="button" 
                  onClick={() => setEditModalOpen(false)}
                  style={{ background: 'transparent', border: '1px solid #334155', color: 'white', padding: '0.5rem 1rem', borderRadius: '8px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <Button type="submit" disabled={isPending} style={{ backgroundColor: '#3b82f6', padding: '0.5rem 1.5rem' }}>
                  {isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirmation === 'delete'}
        title="Move company to Trash Bin?"
        description={`${company.name} will be removed from the active company list. You can restore it later from the Trash Bin.`}
        confirmLabel="Move to Trash Bin"
        tone="danger"
        busy={isPending}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmDelete}
      />
      <ConfirmationDialog
        open={confirmation === 'payment'}
        title="Record manual payment?"
        description={`This confirms payment for ${company.name}, activates its subscription, and records the payment in the billing history.`}
        confirmLabel="Confirm Payment"
        tone="success"
        busy={isPending}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmManualPayment}
      />
    </>
  );
}
