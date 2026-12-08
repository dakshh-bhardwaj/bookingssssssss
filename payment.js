// Load this AFTER the page's main <script>
(() => {
  const API = 'https://script.google.com/macros/s/AKfycbz8HfmRm3Ush1hYoMymAimqg0Yw26hIuglBeJ9lmnXlWgSMfNVSFnqsNeDbQDgqLnpT/exec';
  const PAYEE = 'Makar Mahotsav';

  // Old local-only features are switched off
  booked.clear();
  document.getElementById('openMyTicketsBtn').style.display = 'none';
  startHoldTimer = () => {};

  const box = document.createElement('div');
  box.style.cssText = 'text-align:center;margin:10px 0';
  box.innerHTML = '<canvas style="background:#fff"></canvas><div class="muted"></div>';
  document.querySelector('.upi-banner').after(box);
  const [canvas, note] = box.children;

  const original = updateSummary;
  updateSummary = () => {
    original();
    const amount = calculateTotals([...selected]).grandTotal;
    box.style.display = amount ? 'block' : 'none';
    if (!amount) return;
    const upi = `upi://pay?pa=${EVENT_CONFIG.upiId}&pn=${encodeURIComponent(PAYEE)}&am=${amount}&cu=INR`;
    QRCode.toCanvas(canvas, upi, { width: 200 });
    note.textContent = `Scan to pay ₹${amount}, then enter the UTR and upload the screenshot.`;
  };

  async function refresh() {
    try {
      const { taken } = await (await fetch(API)).json();
      booked.clear();
      taken.forEach(s => { booked.add(s); selected.delete(s); });
      renderSeats(); renderAttendeeForms(); updateSummary();
    } catch { showMessage('Could not load seat availability. Reload before paying.', true); }
  }

  let busy = false;
  window.addEventListener('click', async e => {
    if (e.target !== bookBtn) return;
    e.stopImmediatePropagation(); // replaces the old instant-ticket handler
    if (busy) return;
    const attendees = sortSeatIds(selected).map(seat => ({ seat, ...seatDrafts[seat] }));
    const utr = document.getElementById('utrInput').value.trim();
    const bad = attendees.find(a => !a.regNo?.trim() || !a.name?.trim() ||
      !/^\d{10}$/.test(a.phone) || !/^\S+@\S+\.\S+$/.test(a.email));
    if (bad) return showMessage(`Check the details for seat ${bad.seat}.`, true);
    if (!/^\d{12}$/.test(utr)) return showMessage('Enter the 12-digit UTR.', true);
    if (!paymentScreenshotDataUrl) return showMessage('Upload the payment screenshot.', true);
    if (!document.getElementById('termsCheck').checked) return showMessage('Accept the guidelines checkbox.', true);

    busy = true;
    showMessage('Submitting, please wait...');
    try {
      const res = await (await fetch(API, { method: 'POST',
        body: JSON.stringify({ attendees, utr, screenshot: paymentScreenshotDataUrl }) })).json();
      if (!res.ok) throw new Error(res.error);
      selected.clear(); seatDrafts = {}; paymentScreenshotDataUrl = '';
      document.getElementById('utrInput').value = '';
      document.getElementById('screenshotInput').value = '';
      document.getElementById('screenshotPreviewBox').style.display = 'none';
      await refresh();
      showMessage(`Received. Booking ID ${res.bookingId}. Tickets will be emailed after payment is verified.`);
    } catch (err) {
      showMessage(`${err.message}. If you already paid, do not pay again; contact the organisers with your UTR.`, true);
    } finally { busy = false; }
  }, true);

  bookBtn.textContent = 'Submit for verification';
  updateSummary();
  refresh();
})();
