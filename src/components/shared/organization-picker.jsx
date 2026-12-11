import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { ORG_CATEGORIES, categoryLabel } from '@/lib/organization-choice';

// The organization a vehicle serves: category, then an existing organization or
// a new one added inline. See src/lib/organization-choice.js.

// Radix Select cannot hold an empty value, so "no organization" has its own.
const NONE = 'NONE';
const CREATE_NEW = '__create__';

export function OrganizationPicker({
  idPrefix,
  category,
  organizationId,
  organizations = [],
  loading = false,
  disabled = false,
  onChange,
  onCreate,
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState(null);
  const [savingNew, setSavingNew] = useState(false);

  const stopCreating = () => {
    setCreating(false);
    setNewName('');
    setCreateError(null);
  };

  const pickCategory = (value) => {
    stopCreating();
    onChange({ organizationCategory: value === NONE ? '' : value, organizationId: '' });
  };

  const pickOrganization = (value) => {
    if (value === CREATE_NEW) {
      setCreating(true);
      return;
    }
    onChange({ organizationCategory: category, organizationId: value });
  };

  const saveNew = async () => {
    const name = newName.trim();
    if (!name) {
      setCreateError('Enter the organization name.');
      return;
    }
    setSavingNew(true);
    setCreateError(null);
    try {
      const created = await onCreate(name);
      onChange({ organizationCategory: category, organizationId: created._id });
      stopCreating();
    } catch (err) {
      setCreateError(err?.message || 'Could not add the organization.');
    } finally {
      setSavingNew(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-org-category`}>Organization category</Label>
          <Select value={category || NONE} onValueChange={pickCategory} disabled={disabled}>
            <SelectTrigger id={`${idPrefix}-org-category`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None (public service)</SelectItem>
              {ORG_CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {creating ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-org-new`}>New {categoryLabel(category).toLowerCase()}</Label>
            <div className="flex gap-2">
              <Input
                id={`${idPrefix}-org-new`}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); saveNew(); }
                }}
                placeholder="Organization name"
                autoComplete="off"
                autoFocus
              />
              <Button type="button" onClick={saveNew} disabled={savingNew}>
                {savingNew ? 'Adding…' : 'Add'}
              </Button>
              <Button type="button" variant="ghost" onClick={stopCreating} disabled={savingNew}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-org`}>Organization</Label>
            <Select
              value={organizationId || ''}
              onValueChange={pickOrganization}
              disabled={disabled || !category || loading}
            >
              <SelectTrigger id={`${idPrefix}-org`}>
                <SelectValue placeholder={category ? 'Select an organization…' : 'None'} />
              </SelectTrigger>
              <SelectContent>
                {organizations.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-muted-foreground">
                    No organizations in this category yet
                  </div>
                ) : (
                  organizations.map((o) => (
                    <SelectItem key={o._id} value={o._id}>{o.name}</SelectItem>
                  ))
                )}
                {onCreate && (
                  <>
                    <SelectSeparator />
                    <SelectItem value={CREATE_NEW}>Create new…</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      {createError && <p className="text-sm text-destructive">{createError}</p>}
      <p className="text-xs text-muted-foreground">
        Service type: {categoryLabel(category)}. It follows the organization, and the vehicle&apos;s driver takes the same organization.
      </p>
    </div>
  );
}
