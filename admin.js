async function fetchBookings() {
  const statusEl = document.getElementById('status');
  statusEl.textContent = 'Loading...';
  try {
    const res = await fetch('/api/bookings');
    if (!res.ok) throw new Error('Network error');
    const bookings = await res.json();
    renderBookings(bookings);
    statusEl.textContent = `Loaded ${bookings.length} bookings`;
  } catch (err) {
    statusEl.textContent = 'Failed to load bookings';
    console.error(err);
  }
}

function renderBookings(bookings) {
  const tbody = document.querySelector('#bookingsTable tbody');
  tbody.innerHTML = '';
  bookings.sort((a,b) => (a.createdAt > b.createdAt ? -1 : 1));
  bookings.forEach(b => {
    const tr = document.createElement('tr');
    const coords = (b.pickup_lat && b.pickup_lng) ? `${b.pickup_lat}, ${b.pickup_lng}` : '';
    tr.innerHTML = `
      <td>${escapeHtml(b.id)}</td>
      <td>${escapeHtml(b.name)}</td>
      <td>${escapeHtml(b.pickup)}</td>
      <td>${escapeHtml(b.destination)}</td>
      <td>${escapeHtml(new Date(b.datetime).toLocaleString())}</td>
      <td>${escapeHtml(coords)}</td>
      <td><button data-id="${escapeHtml(b.id)}" class="small-btn danger">Delete</button></td>
    `;
    tbody.appendChild(tr);
  });

  // attach delete handlers
  tbody.querySelectorAll('button[data-id]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = e.currentTarget.getAttribute('data-id');
      if (!confirm('Delete booking ' + id + '?')) return;
      try {
        const res = await fetch('/api/bookings/' + encodeURIComponent(id), { method: 'DELETE' });
        if (!res.ok) throw new Error('Delete failed');
        await fetchBookings();
      } catch (err) {
        alert('Failed to delete booking');
        console.error(err);
      }
    });
  });
}

function escapeHtml(s) {
  if (s == null) return '';
  return String(s).replace(/[&<>"'`]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;','`':'&#96;'})[c]);
}

document.getElementById('refreshBtn').addEventListener('click', fetchBookings);

// initial load
fetchBookings();
