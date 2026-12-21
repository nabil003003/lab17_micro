const fs = require('fs');
const path = require('path');
const convert = require('xml-js');
const protobuf = require('protobufjs');

const root = protobuf.loadSync(path.join(__dirname, 'employee.proto'));
const EmployeeList = root.lookupType('Employees');

// Liste d'employés de test
const employees = [];
employees.push({ id: 1, name: 'Ali', salary: 9000 });
employees.push({ id: 2, name: 'Kamal', salary: 22000 });
employees.push({ id: 3, name: 'Amal', salary: 23000 });

// Ajout d'un jeu de données plus grand pour un benchmark réaliste (1000 employés)
const benchmarkEmployees = [];
for (let i = 1; i <= 1000; i++) {
  benchmarkEmployees.push({ id: i, name: `Employe_${i}`, salary: 8000 + (i % 50) * 500 });
}

function runSuite(label, list, writeFiles = false) {
  const jsonObject = { employee: list };
  console.log(`\n========== ${label} (${list.length} employés) ==========`);

  // ---------- JSON ----------
  console.time('JSON encode');
  const jsonData = JSON.stringify(jsonObject);
  console.timeEnd('JSON encode');

  console.time('JSON decode');
  const jsonDecoded = JSON.parse(jsonData);
  console.timeEnd('JSON decode');

  // ---------- XML ----------
  const options = { compact: true, ignoreComment: true, spaces: 0 };
  console.time('XML encode');
  const xmlData = '<root>\n' + convert.json2xml(jsonObject, options) + '\n</root>';
  console.timeEnd('XML encode');

  console.time('XML decode');
  const xmlJson = convert.xml2json(xmlData, { compact: true });
  const xmlDecoded = JSON.parse(xmlJson);
  console.timeEnd('XML decode');

  // ---------- Protobuf ----------
  const errMsg = EmployeeList.verify(jsonObject);
  if (errMsg) {
    throw Error(errMsg);
  }

  console.time('Protobuf encode');
  const message = EmployeeList.create(jsonObject);
  const buffer = EmployeeList.encode(message).finish();
  console.timeEnd('Protobuf encode');

  console.time('Protobuf decode');
  const decodedMessage = EmployeeList.decode(buffer);
  const protoDecoded = EmployeeList.toObject(decodedMessage);
  console.timeEnd('Protobuf decode');

  // Taille des fichiers
  const jsonBytes = Buffer.byteLength(jsonData, 'utf8');
  const xmlBytes = Buffer.byteLength(xmlData, 'utf8');
  const protoBytes = buffer.length;

  console.log(`Taille JSON     : ${jsonBytes} octets`);
  console.log(`Taille XML      : ${xmlBytes} octets`);
  console.log(`Taille Protobuf : ${protoBytes} octets`);
  console.log(`Gain Protobuf vs JSON : ${((1 - protoBytes / jsonBytes) * 100).toFixed(1)} %`);
  console.log(`Gain Protobuf vs XML  : ${((1 - protoBytes / xmlBytes) * 100).toFixed(1)} %`);
  console.log(`Vérification décodage -> JSON:${jsonDecoded.employee.length}, XML:${Array.isArray(xmlDecoded.root.employee) ? xmlDecoded.root.employee.length : 1}, Protobuf:${protoDecoded.employee.length}`);

  if (writeFiles) {
    fs.writeFileSync(path.join(__dirname, 'data.json'), jsonData);
    fs.writeFileSync(path.join(__dirname, 'data.xml'), xmlData);
    fs.writeFileSync(path.join(__dirname, 'data.proto'), buffer);
    console.log('\nFichiers écrits : data.json, data.xml, data.proto');
  }
}

runSuite('Exécution standard TP 17', employees, true);
runSuite('Benchmark volumétrique', benchmarkEmployees, false);
