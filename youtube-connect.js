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

root.YouTubeConnect = { authorize };
})(window);
