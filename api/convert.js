const MY_DOMAIN = 'https://marawan-moggs-d6lh.vercel.app';

async function uploadPasteRs(code) {

    try {

        const response = await fetch('https://paste.rs/', {
            method: 'POST',
            headers: {
                'Content-Type': 'text/plain'
            },
            body: code,
            signal: AbortSignal.timeout(12000)
        });

        if (response.ok) {

            const url = (await response.text()).trim();

            const match = url.match(
                /^https?:\/\/paste\.rs\/([A-Za-z0-9]+)$/
            );

            if (match) {
                return {
                    id: match[1],
                    service: 'pr'
                };
            }

        }

    } catch (error) {
        console.error('paste.rs:', error.message);
    }

    return null;

}

async function uploadDpaste(code) {

    try {

        const response = await fetch(
            'https://dpaste.com/api/v2/',
            {
                method: 'POST',

                headers: {
                    'Content-Type':
                        'application/x-www-form-urlencoded'
                },

                body: new URLSearchParams({
                    content: code,
                    syntax: 'lua',
                    expiry_days: '365'
                }),

                signal: AbortSignal.timeout(12000)
            }
        );

        if (response.ok) {

            const url = (await response.text()).trim();

            const match = url.match(
                /^https?:\/\/dpaste\.com\/([A-Za-z0-9]+)(\.txt)?$/
            );

            if (match) {
                return {
                    id: match[1],
                    service: 'dp'
                };
            }

        }

    } catch (error) {
        console.error('dpaste:', error.message);
    }

    return null;

}

module.exports = async (req, res) => {

    if (req.method !== 'POST') {

        res.setHeader('Allow', 'POST');

        return res.status(405).json({
            error: 'Method not allowed'
        });

    }

    try {

        const body = typeof req.body === 'string'
            ? JSON.parse(req.body)
            : (req.body || {});

        const code = body.code || '';

        const rawName = (body.name || '').trim();

        if (typeof code !== 'string' || !code.trim()) {

            return res.status(400).json({
                error: 'Please enter Lua code first'
            });

        }

        if (Buffer.byteLength(code, 'utf8') > 1024 * 1024) {

            return res.status(413).json({
                error: 'Maximum code size is 1 MB'
            });

        }

        const safeName = rawName
            .replace(/[^A-Za-z0-9_.-]/g, '')
            .slice(0, 80);

        let uploaded = await uploadPasteRs(code);

        if (!uploaded) {
            uploaded = await uploadDpaste(code);
        }

        if (!uploaded) {

            return res.status(502).json({
                error: 'Upload failed. Please try again.'
            });

        }

        const id = `${uploaded.service}_${uploaded.id}`;

        const srcParam = safeName
            ? `${safeName}:${id}`
            : id;

        const rawUrl =
            `${MY_DOMAIN}/api/loader?src=${encodeURIComponent(srcParam)}`;

        const loadstring =
            `loadstring(game:HttpGet("${rawUrl}"))()`;

        return res.status(200).json({

            loadstring,

            method: 'url',

            name: safeName,

            note: 'THE SCRIPT DOES NOT OBFUSCATE',

            obfuscated: false

        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            error: 'Internal server error'
        });

    }

};
