' Roda o vigia de memória sem abrir janela. A tarefa agendada chama este arquivo a cada minuto:
'   wscript.exe "<caminho>\ferramentas\terminais\vigia-memoria.vbs"
Set fso = CreateObject("Scripting.FileSystemObject")
pasta = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -File """ & pasta & "\vigia-memoria.ps1""", 0, False
