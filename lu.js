// Smooth scroll to booking section
function scrollToBooking() {
  document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
}

// --- Leaflet + OpenStreetMap (Nominatim) integration ---
let map;
let marker;

const DEFAULT_CENTER = [5.6037, -0.1870]; // Accra

function initLeaflet() {
  map = L.map('map').setView(DEFAULT_CENTER, 13);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  marker = L.marker(DEFAULT_CENTER, { draggable: true, autoPan: true });
  marker.addTo(map).remove(); // keep marker hidden until user picks

  map.on('click', function(e) {
    setPickupFromLatLng(e.latlng.lat, e.latlng.lng);
  });

  marker.on('dragend', function() {
    const p = marker.getLatLng();
    setPickupFromLatLng(p.lat, p.lng);
  });

  // Try browser geolocation to center the map
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition((pos) => {
      map.setView([pos.coords.latitude, pos.coords.longitude], 14);
    }, () => {
      // ignore
    });
  }

  // Setup pickup input autocomplete (datalist) using Nominatim search
  const pickupInput = document.getElementById('pickup');
  let searchTimer = null;
  pickupInput.addEventListener('input', function() {
    const q = this.value.trim();
    const dl = document.getElementById('pickup-list');
    if (searchTimer) clearTimeout(searchTimer);
    if (!q) {
      dl.innerHTML = '';
      return;
    }
    searchTimer = setTimeout(() => {
      searchNominatim(q).then(results => {
        dl.innerHTML = '';
        results.forEach(r => {
          const opt = document.createElement('option');
          opt.value = r.display_name;
          dl.appendChild(opt);
        });
      }).catch(() => {
        dl.innerHTML = '';
      });
    }, 300);
  });

  // When user leaves the pickup input, attempt to resolve the typed address to coordinates
  pickupInput.addEventListener('change', function() {
    const q = this.value.trim();
    if (!q) return;
    searchNominatim(q, 1).then(results => {
      if (results && results[0]) {
        const r = results[0];
        setPickupFromLatLng(parseFloat(r.lat), parseFloat(r.lon));
      }
    }).catch(() => {});
  });
}

function placeMarkerAndPan(lat, lng) {
  marker.setLatLng([lat, lng]);
  if (!map.hasLayer(marker)) marker.addTo(map);
  map.panTo([lat, lng]);
}

function setPickupFromLatLng(lat, lng) {
  placeMarkerAndPan(lat, lng);
  // Reverse geocode via Nominatim
  fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`)
    .then(r => r.json())
    .then(data => {
      const addr = data && (data.display_name || '');
      setPickupFields(addr, lat, lng);
    }).catch(() => {
      setPickupFields('', lat, lng);
    });
}

function setPickupFields(address, lat, lng) {
  if (address) document.getElementById('pickup').value = address;
  document.getElementById('pickup_lat').value = lat;
  document.getElementById('pickup_lng').value = lng;
}

function searchNominatim(query, limit = 5) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=${limit}`;
  return fetch(url).then(r => r.json());
}

// Booking form handling: simulate booking and show confirmation including pickup coordinates
document.getElementById('bookingForm').addEventListener('submit', function(e) {
  e.preventDefault();

  const name = document.getElementById('name').value;
  const pickup = document.getElementById('pickup').value;
  const destination = document.getElementById('destination').value;
  const datetime = document.getElementById('datetime').value;
  const lat = document.getElementById('pickup_lat').value || 'n/a';
  const lng = document.getElementById('pickup_lng').value || 'n/a';

  const msg = `🚗 Thank you, ${name}! Your ride from ${pickup || 'selected point'} to ${destination} on ${new Date(datetime).toLocaleString()} has been booked successfully.`;
  const coordInfo = `Pickup coordinates: ${lat}, ${lng}`;

  const confirmationEl = document.getElementById('confirmationMsg');
  confirmationEl.innerHTML = `<strong>${msg}</strong><br><small>${coordInfo}</small>`;

  // Reset some form fields
  document.getElementById('destination').value = '';
  document.getElementById('datetime').value = '';

  // Send booking to local backend (if available). This is non-blocking; we still show the confirmation.
  try {
    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        pickup,
        destination,
        datetime,
        pickup_lat: lat,
        pickup_lng: lng,
        createdAt: new Date().toISOString()
      })
    }).then(res => res.json()).then(data => {
      if (data && data.id) {
        confirmationEl.innerHTML += `<br><small>Booking saved (ID: ${data.id})</small>`;
      }
    }).catch(err => {
      console.warn('Could not save booking to server:', err);
      confirmationEl.innerHTML += `<br><small>Booking not saved to server (offline).</small>`;
    });
  } catch (err) {
    console.warn('Booking POST failed:', err);
  }
});

// Initialize Leaflet when DOM is ready
document.addEventListener('DOMContentLoaded', initLeaflet);