module.exports = async (req, res) => {
    // Biar bisa diakses dari aplikasi/web mana aja (Anti-CORS)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    const url = req.url;

    // 1. ENDPOINT BIKIN EMAIL BARU: /api/gen
    if (url.includes('/api/gen')) {
        try {
            // Ambil domain aktif dari mail.tm
            const domainRes = await fetch('https://api.mail.tm/domains');
            const domainData = await domainRes.json();
            const activeDomain = domainData['hydra:member'][0].domain;

            // Generate nama acak
            const username = 'tmp_' + Math.random().toString(36).substring(2, 10);
            const emailAddress = `${username}@${activeDomain}`;
            const password = 'password_rahasia_123';

            // Daftarin email ke server
            const accountRes = await fetch('https://api.mail.tm/accounts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ address: emailAddress, password: password })
            });
            const accountData = await accountRes.json();

            // Ambil token akses buat baca inbox nanti
            const tokenRes = await fetch('https://api.mail.tm/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ address: emailAddress, password: password })
            });
            const tokenData = await tokenRes.json();

            return res.json({
                success: true,
                email: accountData.address,
                token: tokenData.token,
                msg: "Email berhasil dibuat! Simpan TOKEN-nya buat cek inbox."
            });

        } catch (err) {
            return res.json({ success: false, error: "Gagal bikin email baru", detail: err.message });
        }
    }

    // 2. ENDPOINT CEK INBOX: /api/inbox?token=TOKEN_LU
    if (url.includes('/api/inbox')) {
        const urlParams = new URL(req.url, `http://${req.headers.host}`);
        const token = urlParams.searchParams.get('token');

        if (!token) {
            return res.json({ success: false, error: 'Mana tokennya? Masukin di ujung link (?token=...)' });
        }

        try {
            // Tarik data email masuk pake token JWT
            const inboxRes = await fetch('https://api.mail.tm/messages', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const inboxData = await inboxRes.json();

            const listPesan = (inboxData['hydra:member'] || []).map(msg => ({
                id_pesan: msg.id,
                dari: msg.from.address,
                nama_pengirim: msg.from.name,
                judul: msg.subject,
                isi_singkat: msg.intro,
                waktu: msg.createdAt
            }));

            return res.json({
                success: true,
                jumlah_email: listPesan.length,
                inbox: listPesan
            });

        } catch (err) {
            return res.json({ success: false, error: 'Gagal ambil data inbox', detail: err.message });
        }
    }

    // Tampilan default kalau link utama diakses
    res.json({
        status: "API Temp Mail Ready!",
        fitur: {
            bikin_email: "/api/gen",
            cek_inbox: "/api/inbox?token=ISI_TOKEN_LU"
        }
    });
};
