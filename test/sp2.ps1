param([string]$Out)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice(($s.GetInstalledVoices() | ? { $_.VoiceInfo.Culture.Name -eq 'de-DE' } | select -First 1).VoiceInfo.Name)
$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,'Sixteen','Mono'); $o=[string][char]0xF6; $u=[string][char]0xFC
$t = @{ ptt="Stell einen Timer auf zehn Minuten"; nurname="Max"; danach="Wie sp$([char]0xE4)t ist es?"; msg="Max, schreib Torben, dass ich gleich online komme"; ja="Ja, mach das"; zwei="Max, mach die Lautst$([char]0xE4)rke auf drei$([char]0xDF)ig und tanz mal"; film="Der Max hat gestern ein neues Auto gekauft"; tab="Max, geh auf den anderen Bildschirm" }
foreach($k in $t.Keys){ $s.SetOutputToWaveFile("$Out\$k.wav",$f); $s.Speak($t[$k]); $s.SetOutputToNull() }
