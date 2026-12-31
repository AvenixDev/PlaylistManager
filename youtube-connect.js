(function(root) {
    'use strict';

    const CLIENT_ID = '58384762222-ouu5tki730l5a6dra0cmnvt3ko2cl5dk.apps.googleusercontent.com';
    const SCOPE = 'https://www.googleapis.com/auth/youtube.readonly';

    function authorize() {
        return new Promise((resolve, reject) => {
            const oauth = root.google?.accounts?.oauth2;

            if (!oauth) {
                reject(new Error('Google authentication is unavailable.'));
                return;
            }

            const client = oauth.initTokenClient({
                client_id: CLIENT_ID,
                scope: SCOPE,

                callback(response) {
                    if (response.error) {
                        reject(new Error(response.error));
                    } else if (!response.access_token ||
                        !oauth.hasGrantedAllScopes(response, SCOPE)) {
                        reject(new Error('Library access was not granted.'));
                    } else {
                        resolve(response.access_token);
                    }
                },

                error_callback(error) {
                    reject(new Error(error.type || 'Authorization failed.'));
                }
            });

            client.requestAccessToken();
        });
    }

    async function readLiked(token, onProgress = () => {}) {
        const tracks = [];
        const seen = new Set();
        const pages = new Set();

        let pageToken = '';
        let scanned = 0;

        do {
            if (pages.has(pageToken)) {
                throw new Error('YouTube repeated a page.');
            }

            pages.add(pageToken);

            const params = new URLSearchParams({
                part: 'snippet',
                myRating: 'like',
                maxResults: '50',
                fields: 'nextPageToken,items(id,snippet(title,channelTitle,categoryId))'
            });

            if (pageToken) {
                params.set('pageToken', pageToken);
            }

            const response = await fetch(
                'https://www.googleapis.com/youtube/v3/videos?' + params,
                {
                    headers: {
                        Authorization: 'Bearer ' + token
                    },
                    cache: 'no-store',
                    credentials: 'omit',
                    redirect: 'error',
                    signal: AbortSignal.timeout(25000)
                }
            );

            if (!response.ok) {
                throw new Error('YouTube request failed (' + response.status + ').');
            }

            const data = await response.json();

            if (!Array.isArray(data.items)) {
                throw new Error('Invalid YouTube response.');
            }

            for (const item of data.items) {
                if (scanned >= 1000) break;
                scanned++;

                const s = item.snippet;

                if (s?.categoryId !== '10' || !s.title ||
                    !/^[A-Za-z0-9_-]{11}$/.test(item.id || '') ||
                    seen.has(item.id)) continue;

                seen.add(item.id);

                const artist = / - Topic$/i.test(s.channelTitle || '')
                    ? s.channelTitle.replace(/ - Topic$/i, '')
                    : '';

                tracks.push({
                    title: s.title,
                    artist,
                    primary: artist,
                    album: '',
                    id: item.id,
                    source: 'YouTube Music'
                });
            }

            onProgress(scanned);

            pageToken = typeof data.nextPageToken === 'string'
                ? data.nextPageToken : '';

        } while (pageToken && scanned < 1000 && pages.size < 50);

        return tracks;
    }

    root.YouTubeConnect = { authorize, readLiked };
})(window);