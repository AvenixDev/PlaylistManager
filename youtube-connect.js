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
                    return;
                }

                if (!response.access_token ||
                    !oauth.hasGrantedAllScopes(response, SCOPE)) {
                    reject(new Error('Library access was not granted.'));
                    return;
                }

                resolve(response.access_token);
            },

            error_callback(error) {
                reject(new Error(error.type || 'Authorization failed'));
            }
        });

        client.requestAccessToken();
    });
}
async function readLiked(token) {
    const tracks = [];
    let pageToken = '';

    do {
        const params = new URLSearchParams({
            part: 'snippet',
            myRating: 'like',
            maxResults: '50'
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
                cache: 'no-store'
            }
        );

        if (!response.ok) {
            throw new Error('YouTube request failed: ' + response.status);
        }

        const data = await response.json();

        for (const item of data.items) {
            if (item.snippet.categoryId !== '10') continue;

            tracks.push({
                title: item.snippet.title,
                channel: item.snippet.channelTitle,
                videoId: item.id
            });
        }

        pageToken = data.nextPageToken || '';

    } while (pageToken);

    return tracks;
}
root.YouTubeConnect = { authorize, readLiked };
})(window);
