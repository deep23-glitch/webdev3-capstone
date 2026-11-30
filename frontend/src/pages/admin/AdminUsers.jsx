import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../../api/client';
import { Alert, Avatar, EmptyState, Pagination, Spinner } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';

const ROLE_TABS = [
  { value: '', label: 'All users' },
  { value: 'PATIENT', label: 'Patients' },
  { value: 'DOCTOR', label: 'Doctors' },
  { value: 'ADMIN', label: 'Admins' },
];

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [role, setRole] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (role) params.set('role', role);
      if (search.trim()) params.set('q', search.trim());
      const { data } = await api.get(`/api/admin/users?${params.toString()}`);
      setUsers(data.data);
      setMeta(data.meta);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, role, search]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (target) => {
    const nextState = !target.isActive;
    if (!window.confirm(`${nextState ? 'Activate' : 'Deactivate'} ${target.name}?`)) return;

    setBusyId(target.id);
    try {
      await api.patch(`/api/admin/users/${target.id}/status`, { isActive: nextState });
      toast.success(`User ${nextState ? 'activated' : 'deactivated'}`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Manage users</h1>
          <p>Deactivating an account blocks login but preserves medical history.</p>
        </div>
      </div>

      <div className="tabs">
        {ROLE_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={`tab ${role === tab.value ? 'active' : ''}`}
            onClick={() => {
              setRole(tab.value);
              setPage(1);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form
        className="filters mb-2"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(query);
        }}
      >
        <div className="field" style={{ maxWidth: 320 }}>
          <label htmlFor="user-search">Search by name or e-mail</label>
          <input
            id="user-search"
            type="search"
            value={query}
            placeholder="e.g. Priya"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm">
          Search
        </button>
        {search && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setQuery('');
              setSearch('');
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
      </form>

      {error && <Alert variant="error" title="Could not load users">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading users" />
      ) : users.length === 0 ? (
        <div className="card">
          <EmptyState icon="users" title="No users found" message="Try a different search or role filter." />
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Contact</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="row">
                        <Avatar src={user.avatarUrl} name={user.name} size="sm" />
                        <div>
                          <div className="strong small">{user.name}</div>
                          <small className="muted mono">{user.id.slice(-8)}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${user.role === 'ADMIN' ? 'badge-confirmed' : user.role === 'DOCTOR' ? 'badge-success' : 'badge-neutral'}`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="small">
                      {user.email}
                      {user.phone && <div className="muted">{user.phone}</div>}
                    </td>
                    <td className="small">{formatDate(user.createdAt)}</td>
                    <td>
                      <span className={`badge ${user.isActive ? 'badge-success' : 'badge-cancelled'}`}>
                        {user.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="list-row-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${user.isActive ? 'btn-danger' : 'btn-success'}`}
                          disabled={busyId === user.id || user.id === currentUser?.id}
                          title={user.id === currentUser?.id ? 'You cannot change your own status' : undefined}
                          onClick={() => toggleStatus(user)}
                        >
                          {user.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPageChange={setPage} />
        </div>
      )}
    </>
  );
}
