#!/usr/bin/env node
/**
 * Empacota extensao-vscode/ num .vsix para instalar com: code --install-extension <arquivo>
 * Copiar a pasta à mão para ~/.vscode/extensions não funciona: o VS Code só carrega extensão registrada.
 * Sem dependências: monta o zip (sem compressão) direto. Uso: node ferramentas/terminais/empacotar-extensao.mjs [saida.vsix]
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const pasta = join(dirname(fileURLToPath(import.meta.url)), 'extensao-vscode');
const pkg = JSON.parse(readFileSync(join(pasta, 'package.json'), 'utf8'));
const id = `${pkg.publisher}.${pkg.name}`;
const saida = process.argv[2] ?? join(process.cwd(), `${pkg.name}-${pkg.version}.vsix`);

const manifesto = `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="${pkg.name}" Version="${pkg.version}" Publisher="${pkg.publisher}" />
    <DisplayName>${pkg.displayName}</DisplayName>
    <Description xml:space="preserve">${pkg.description ?? ''}</Description>
    <Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="${pkg.engines.vscode}" /></Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code" /></Installation>
  <Dependencies />
  <Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" /></Assets>
</PackageManifest>
`;
const tipos = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".json" ContentType="application/json" /><Default Extension=".js" ContentType="application/javascript" />
  <Default Extension=".vsixmanifest" ContentType="text/xml" />
</Types>
`;

const arquivos = [
  ['[Content_Types].xml', Buffer.from(tipos)],
  ['extension.vsixmanifest', Buffer.from(manifesto)],
  ...readdirSync(pasta).map((n) => [`extension/${n}`, readFileSync(join(pasta, n))]),
];

// zip sem compressão (método 0)
const partes = [];
const central = [];
let pos = 0;
for (const [nome, dados] of arquivos) {
  const n = Buffer.from(nome);
  const crc = crc32(dados);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(dados.length, 18); local.writeUInt32LE(dados.length, 22);
  local.writeUInt16LE(n.length, 26);
  const cab = Buffer.alloc(46);
  cab.writeUInt32LE(0x02014b50, 0); cab.writeUInt16LE(20, 4); cab.writeUInt16LE(20, 6); cab.writeUInt16LE(0x0800, 8);
  cab.writeUInt32LE(crc, 16); cab.writeUInt32LE(dados.length, 20); cab.writeUInt32LE(dados.length, 24);
  cab.writeUInt16LE(n.length, 28); cab.writeUInt32LE(pos, 42);
  partes.push(local, n, dados);
  central.push(cab, n);
  pos += 30 + n.length + dados.length;
}
const tamCentral = central.reduce((a, b) => a + b.length, 0);
const fim = Buffer.alloc(22);
fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(arquivos.length, 8); fim.writeUInt16LE(arquivos.length, 10);
fim.writeUInt32LE(tamCentral, 12); fim.writeUInt32LE(pos, 16);
writeFileSync(saida, Buffer.concat([...partes, ...central, fim]));
console.log(`✅ ${id} ${pkg.version} → ${saida}\n   Instale: code --install-extension "${saida}"`);
