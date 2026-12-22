param([string]$Out)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.GetInstalledVoices() | % { $_.VoiceInfo.Name + ' ' + $_.VoiceInfo.Culture }
$de = ($s.GetInstalledVoices() | ? { $_.VoiceInfo.Culture.Name -eq 'de-DE' } | select -First 1).VoiceInfo.Name
$s.SelectVoice($de)
$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,'Sixteen','Mono')
$t = @{ spotify="Max, oeffne Spotify und spiele den Song Blue Bands von Weiland ab"; anruf="Max, rufe Torben an"; suche="Max, suche im Browser nach s$([char]0xFC)$([char]0xDF)en Katzenvideos"; nix="Ich glaube wir gehen morgen einfach einkaufen" }
foreach($k in $t.Keys){ $s.SetOutputToWaveFile("$Out\$k.wav",$f); $s.Speak($t[$k].Replace('oe',[string][char]0xF6)); $s.SetOutputToNull() }
