const assert = require('node:assert/strict');
const zip = globalThis.zip = require('./vendor/zip.min.js');
const li = require('./library-import.js');

zip.configure({ useWebWorkers: false });

async function test() {
    const writer = new zip.ZipWriter(new zip.BlobWriter());

    await writer.add(
        'music library songs.csv',
        new zip.TextReader(
            'Title,Artist,Album\nTest Song,Test Artist,Test Album'
        )
    );

    await writer.add(
        'unrelated.csv',
        new zip.TextReader('Title,Artist\nIgnored Song,Ignored Artist')
    );

    const archive = await writer.close();
    const parts = await li.readArchive(archive, 'YouTube Music');
    const result = li.combine(parts);

    assert.equal(result.tracks.length, 1);
    assert.equal(result.tracks[0].title, 'Test Song');

    console.log('PASS: ZIP extraction, parsing and file filtering.');
}

test().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
