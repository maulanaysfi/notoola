$(document).ready(async function() {
    await loadMicrophones();
});

$('.ui.dropdown').dropdown();

$('.message .close')
  .on('click', function() {
    $(this)
      .closest('.message')
      .transition('fade')
    ;
  })
;

$('#sidebarButton').on('click', function() {
    $('.ui.sidebar').sidebar({
        transition: 'overlay'
    }).sidebar('show');
})
;

$('#openPreferences').on('click', function() {
    $('#preferences')
        .modal({
            transition: 'fade',
            closable: true,
            allowMultiple: true,
            duration: 400,
        })
        .modal('show')
    ;
    $('.ui.sidebar').sidebar({
        transition: 'overlay'
    }).sidebar('hide');
})
;

$('#openHistory').on('click', function() {
    $('#history')
        .modal({
            transition: 'fade',
            duration: 400,
        })
        .modal('show')
    ;
    $('.ui.sidebar').sidebar({
        transition: 'overlay'
    }).sidebar('hide');
})
;

var micLabels = ['Paling rendah', 'Rendah', 'Normal', 'Tinggi', "Paling tinggi"]

$('#micSensitivityButton').on('click', function() {
    $('#micSensitivityModal')
        .modal({
            blurring: true,
            transition: 'fade',
            closable: false,
            allowMultiple: true,
            duration: 400,
        })
        .modal('show')
    ;
})
;

$('#micSensitivitySlider')
    .slider({
        interpretLabel: function(value) {
            return micLabels[value];
        },
        max: 4,
        autoAdjustLabel: false
    })
;

$('#profileButton').popup({
    popup: $('#profilePopup'),
    on: 'click',
    position: 'bottom right',
    hoverable: true
    })
;

$('#editProfileButton').on('click', function() {
    $('#editProfileModal')
        .modal({
            transition: 'fade',
            closable: true,
            duration: 400,
        })
        .modal('show')
    ;
    $('#profilePopup').popup('hide all')
    ;
})

$('#languageSelect').dropdown(); // Inisialisasi dropdown

// 1. Ambil bahasa tersimpan dari localStorage, lalu set ke dropdown saat halaman dimuat
const savedLang = localStorage.getItem('lang');
if (savedLang) {
  $('#languageSelect').dropdown('set selected', savedLang);
}

// 2. Simpan nilai bahasa sementara saat dropdown berubah (jangan reload dulu!)
let selectedLang = savedLang || null;

$('#languageSelect').on('change', function () {
  selectedLang = $(this).val(); // simpan ke variabel sementara
});

// 3. Saat tombol Save ditekan, baru simpan ke localStorage & reload halaman
$('#savePreferencesButton').on('click', function () {
  if (selectedLang) {
    localStorage.setItem('lang', selectedLang); // simpan ke localStorage

    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set('lang', selectedLang);

    // Reload dengan bahasa yang dipilih
    window.location.href = currentUrl.toString();
  } else {
    // Jika belum memilih, hanya tutup modal
    $('#preferences').modal('hide');
  }
});


setTimeout(() => {
  $('#successMessage').fadeOut();
}, 1500);

setTimeout(() => {
    $('#formMessage').transition('fade');
}, 1500);

const liveTextDiv = document.getElementById('main-text-container');
const summarizedTextDiv = document.getElementById('summarized-text-container');

async function updateLiveTextRecord() {
    try {
        const text = await window.electronAPI.readTextFile('venv/output.txt');
        if (liveTextDiv) liveTextDiv.textContent = text;
    } catch (error) {
        console.error('Failed to load Live Text:', error);
    }
}

async function updateLiveTextSummarized() {
    try {
        const text = await window.electronAPI.readTextFile('venv/response.txt');
        if (summarizedTextDiv) summarizedTextDiv.innerHTML = text;
    } catch (error) {
        console.error('Failed to load Response:', error);
    }
}
    
updateLiveTextRecord();
setInterval(updateLiveTextRecord, 1000);

updateLiveTextSummarized();
setInterval(updateLiveTextSummarized, 1000);

function updateStatusText(newText) {
    const $status = $("#buttonStatus");
    $status
        .transition('fade out', 300)
            setTimeout(() => {
                $status
                    .queue(function(next) {
                        $(this).text(newText);
                        next();
                    })
                    .transition('fade in', 300);
            }, 300)
}

$('#startRecord').on('click', function() {
    if (!$('#summarizedContainer').is(':visible')) {
        $('#summarizedContainer').transition('fade');
    }

    window.electronAPI.toggleRecord();

    const $micIconContainer = $(this).find(".mic-container");
    const $micLoader = $(this).find(".mic-loader");

    $micIconContainer.removeClass("visible").addClass("hidden");
    $micLoader.removeClass("hidden").addClass("visible");

    setTimeout(() => {
        $micLoader.removeClass("visible").addClass("hidden");
        $micIconContainer.removeClass("hidden").addClass("visible");
    }, 2000);
});

// Electron API
window.electronAPI.onRecordStarted((message) => {
    const $micIcon = $("#mic-icon");

    console.log(message);
    updateStatusText(window.localeStrings.mic.starting);
    setTimeout(() => {
        updateStatusText(window.localeStrings.mic.started);
        $micIcon.removeClass("black").addClass("red");
    }, 1500);
});

window.electronAPI.onRecordResponse((response) => {
    console.log('Received from Python: ', response);
});

window.electronAPI.onRecordStopped((message) => {
    console.log(message);
    updateStatusText("Tekan tombol mikrofon untuk memulai.");
    
    const $startButton = $('#startRecord');
    const $micIcon = $("#mic-icon");
    const $micIconContainer = $startButton.find(".mic-container");
    const $micLoader = $startButton.find(".mic-loader");
    
    $micIconContainer.removeClass("hidden").addClass("visible");
    $micLoader.removeClass("visible").addClass("hidden");
    $micIcon.removeClass("red").addClass("black");
});

window.electronAPI.onRecordError((error) => {
    console.error('Python Error:', error);
});

window.electronAPI.onRecordClosed((message) => {
    console.log(message);
});

window.electronAPI.onSummarizedResponse((response) => {
    console.log('Received from summarized Python process:', response);

    const summaryText = response;
    fetch('http://localhost:57575/api/save-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: summaryText })
    })
    .then(res => {
        if (!res.ok) throw new Error('Network error');
        return res.json();
    })
    .then(data => {
        console.log(data);
    })
    .catch(err => {
        console.error('Fetch error:', err);
    });
});

window.electronAPI.onSummarizedError((error) => {
    console.error('Summarized Python Error:', error);
    // $("#summarized-text-container").text(`Error: ${error}`);
});

window.electronAPI.onSummarizedClosed((message) => {
    console.log('Summarized Python Process Closed:', message);

});

// get mic devices
async function loadMicrophones() {
    try {
        // showStatus('Loading microphones...', 'info');
        
        await navigator.mediaDevices.getUserMedia({ audio: true });
        
        const devices = await navigator.mediaDevices.enumerateDevices();
        const microphones = devices.filter(device => device.kind === 'audioinput');
        
        const $select = $('#microphone-select');
        $select.empty().append('<option value="">-- Select Microphone --</option>');
        
        microphones.forEach(mic => {
            $select.append(
                $('<option></option>')
                    .val(mic.deviceId)
                    .text(mic.label || `Microphone ${$select.find('option').length}`)
            );
        });
        
        // if (microphones.length === 0) {
        //     showStatus('No microphones found', 'warning');
        // } else {
        //     showStatus(`Found ${microphones.length} microphone(s)`, 'success');
        // }
        
    } catch (error) {
        console.error('Error loading microphones:', error);
        // showStatus('Error accessing microphones: ' + error.message, 'error');
    }
}

function showStatus(message, type) {
    const $status = $('#micDeviceStatus');
    $status.text(message).removeClass().addClass('status-message ' + type);
}

console.log("Renderer process loaded!");