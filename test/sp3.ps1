param([string]$Out)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice(($s.GetInstalledVoices() | ? { $_.VoiceInfo.Culture.Name -eq 'de-DE' } | select -First 1).VoiceInfo.Name)
$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,'Sixteen','Mono')
$t = @{ kurzja="Ja."; kurznein="Nein." }; foreach($k in $t.Keys){ $s.SetOutputToWaveFile("$Out\$k.wav",$f); $s.Speak($t[$k]); $s.SetOutputToNull() }
