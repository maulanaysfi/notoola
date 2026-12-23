const { desktopCapturer } = require('electron')

async function getAudioDevices() {
    try {
        const sources = await desktopCapturer.getSources({
            types: ['audio']
        });

        return sources.map(source => ({
            id: source.id,
            name: source.name
        }));
    } catch (error) {
        console.error('Error while getting audio devices: ', error);
        return [];
    }
}