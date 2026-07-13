'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Role } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { SearchInput } from '@/components/shared/search-input';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Select, FieldError } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList, useDebouncedValue } from '@/lib/use-paginated';
import { api } from '@/lib/api-client';
import { useToast } from '@/lib/toast-context';
import { StaffUserRow } from '@/lib/types';
import { errorMessage, formatDate, isValidEmail } from '@/lib/utils';
import { ROLE_LABELS } from '@/lib/nav';

export default function UsersPage() {
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<StaffUserRow | null>(null);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, roleFilter]);

  const { data, loading, error, reload } = usePaginatedList<StaffUserRow>('/users', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    role: roleFilter || undefined,
  });

  async function toggleActive(u: StaffUserRow) {
    try {
      await api.patch(`/users/${u.id}/${u.isActive ? 'disable' : 'enable'}`);
      toast({ title: `User ${u.isActive ? 'disabled' : 'enabled'}`, variant: 'success' });
      reload();
    } catch (err) {
      toast({ title: 'Action failed', description: errorMessage(err), variant: 'error' });
    }
  }

  return (
    <div>
      <PageHeader
        title="Staff Users"
        description="Manage internal accounts and access."
        actions={<Button onClick={() => setCreateOpen(true)}>+ New user</Button>}
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email..." />
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-56">
            <option value="">All roles</option>
            {Object.values(Role).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Email</TH>
                  <TH>Role</TH>
                  <TH>Last login</TH>
                  <TH>Status</TH>
                  <TH></TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((u) => (
                  <TR key={u.id}>
                    <TD className="font-medium">{u.name}</TD>
                    <TD>{u.email}</TD>
                    <TD>{ROLE_LABELS[u.role]}</TD>
                    <TD>{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</TD>
                    <TD>
                      <Badge tone={u.isActive ? 'success' : 'muted'}>{u.isActive ? 'Active' : 'Disabled'}</Badge>
                    </TD>
                    <TD>
                      <div className="flex gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setResetTarget(u)}>
                          Reset password
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => toggleActive(u)}>
                          {u.isActive ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            {data && (
              <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={setPage} />
            )}
          </>
        )}
      </Card>

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={reload} />
      <ResetPasswordDialog user={resetTarget} onClose={() => setResetTarget(null)} />
    </div>
  );
}

function CreateUserDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(Role.SALES_EXECUTIVE);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setRole(Role.SALES_EXECUTIVE);
      setError(null);
    }
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !isValidEmail(email) || password.length < 8) {
      setError('Enter a valid name, email, and a password of at least 8 characters');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/users', { name, email, phone: phone || undefined, password, role });
      toast({ title: 'User created', variant: 'success' });
      onCreated();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="New staff user">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="u-name">Name</Label>
          <Input id="u-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="u-email">Email</Label>
          <Input id="u-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="u-phone">Phone (optional)</Label>
          <Input id="u-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="u-password">Temporary password</Label>
          <Input id="u-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="u-role">Role</Label>
          <Select id="u-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {Object.values(Role)
              .filter((r) => r !== Role.CUSTOMER)
              .map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
          </Select>
        </div>
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Create user
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: StaffUserRow | null; onClose: () => void }) {
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPassword('');
    setError(null);
  }, [user]);

  async function submit() {
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.patch(`/users/${user!.id}/reset-password`, { password });
      toast({ title: 'Password reset', variant: 'success' });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={!!user} onClose={onClose} title={`Reset password for ${user?.name ?? ''}`}>
      <div className="space-y-4">
        <div>
          <Label htmlFor="reset-password">New password</Label>
          <Input id="reset-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FieldError>{error}</FieldError>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting}>
            Reset password
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
