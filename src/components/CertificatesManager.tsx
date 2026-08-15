import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Button, Input, Select } from './ui';
import { authFetch } from '../contexts/AuthContext';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { format } from 'date-fns';

export const generateSharedHTML = (data: any) => {
  const clean = (v: string | undefined | null): string => (v ?? '').replace(/["""''`\u2018\u2019\u201C\u201D]/g, '').replace(/\uFFFD/g, ',');
  const formattedDate = format(new Date(data.createdAt || new Date()), 'do MMMM, yyyy');

  let html = `<div style="font-family: 'Times New Roman', Times, serif; color: #000;">`;
  html += `<div style="display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 16px;">
    <div><strong>Ref:</strong> <strong>${clean(data.referenceNumber)}</strong></div>
    <div><strong>Date:</strong> <strong>${formattedDate}</strong></div>
  </div>`;

  const isFemale = data.gender === 'Female';
  const sal = isFemale ? 'MS.' : 'MR.';
  const pn = isFemale ? 'she' : 'he';
  const pos = isFemale ? 'Her' : 'His';
  const obj = isFemale ? 'her' : 'him';

  let parsedBacklogs: { semester: string, count: number }[] = [];
  if (data.backlogSemesters) {
    try {
      parsedBacklogs = JSON.parse(data.backlogSemesters);
    } catch (e) {
      if (data.backlogCount > 0) {
        parsedBacklogs = [{ semester: clean(data.backlogSemesters), count: data.backlogCount }];
      }
    }
  }

  const toRomanSemester = (str: string): string => {
    const matches = str.match(/\d+/g);
    if (!matches || matches.length === 0) return str;
    const romanMap = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
    const romans = matches.map(m => romanMap[parseInt(m, 10)] || m);
    if (romans.length === 1) return `Semester ${romans[0]}`;
    const last = romans.pop();
    return `Semesters ${romans.join(', ')} and ${last}`;
  };

  let nocBacklogSentence = '';
  let lorBacklogSentence = '';
  if (parsedBacklogs.length === 0) {
    nocBacklogSentence = `However, ${pn} will have to attend remaining examinations as per the university curriculum.`;
  } else {
    const backlogStrings = parsedBacklogs.map(b => `${b.count} pending backlog${b.count > 1 ? 's' : ''} in ${toRomanSemester(clean(b.semester))}`);
    let backlogText = '';
    if (backlogStrings.length === 1) {
      backlogText = backlogStrings[0];
    } else {
      const last = backlogStrings.pop();
      backlogText = `${backlogStrings.join(', ')} and ${last}`;
    }
    nocBacklogSentence = `As per the records, the student has a total of ${backlogText}, and ${pn} has to attend the remaining examinations as per the university curriculum.`;
    lorBacklogSentence = `As per the record, ${pn} has ${backlogText} and ${pn} will have to attend remaining examinations as per the university curriculum.`;
  }

  if (data.type === 'NOC') {
    html += `<h2 style="text-align: center; font-size: 20px; margin-bottom: 30px; text-decoration: underline;"><strong>NO OBJECTION CERTIFICATE</strong></h2>`;

    let p1 = `This is to certify that <strong>${sal} ${clean(data.studentName)?.toUpperCase()}, </strong> Admission No. <strong>${clean(data.admissionNo)} </strong> is a student of <strong>${clean(data.programme)} </strong>(Batch <strong>${clean(data.batch)}</strong>) at Northbridge Institute. ${pos} theory course work has been completed till <strong>${clean(data.semester)?.replace(/\.+$/, '')} semester. </strong>`;
    p1 += nocBacklogSentence;

    html += `<p style="margin-bottom: 20px; font-size: 16px; text-align: justify; line-height: 1.5;">${p1}</p>`;

    let p2 = `We don't have any objection in allowing ${obj} to join your esteemed organization <strong>${clean(data.companyName)}, </strong><strong>${clean(data.companyAddress)} </strong> from <strong>${clean(data.startDate)} </strong> to <strong>${clean(data.endDate)} </strong> as <strong>${clean(data.designation)}</strong>.`;
    html += `<p style="margin-bottom: 30px; font-size: 16px; text-align: justify; line-height: 1.5;">${p2}</p>`;

  } else {
    // LOR
    html += `<p style="margin-bottom: 5px; font-size: 16px;">To</p>`;
    if (data.managerName) {
        html += `<p style="margin-bottom: 5px; font-size: 16px;"><strong>${clean(data.managerName)}</strong></p>`;
    }
    html += `<p style="margin-bottom: 5px; font-size: 16px;"><strong>${clean(data.companyName) || 'Organization Name'}</strong></p>`;
    html += `<p style="margin-bottom: 12px; font-size: 16px;"><strong>${clean(data.companyAddress) || ''}</strong></p>`;
    
    html += `<h2 style="text-align: center; font-size: 20px; margin-bottom: 12px; text-decoration: underline;"><strong>LETTER OF RECOMMENDATION</strong></h2>`;

    html += `<p style="margin-bottom: 8px; font-size: 16px;">Dear Sir/Madam,</p>`;
    html += `<p style="margin-bottom: 8px; font-size: 16px;">Greetings from Northbridge Institute!!</p>`;
    html += `<p style="margin-bottom: 8px; font-size: 16px; text-align: justify; line-height: 1.5;">We feel privileged to introduce Northbridge Institute as one of the leading and quality driven University in Delhi-NCR Region. The University is recognized by the University Grant Commission (UGC).</p>`;
    html += `<p style="margin-bottom: 8px; font-size: 16px; text-align: justify; line-height: 1.5;">Northbridge Institute is devoted to excellence in teaching, research and innovation. The University has an enrollment of over 30,000 students.</p>`;
    html += `<p style="margin-bottom: 8px; font-size: 16px; text-align: justify; line-height: 1.5;">Further, we would like to furnish that as a part of the course curriculum, our students are required to undergo Internship Program. The minimum Internship Duration will be for <em>${clean(data.duration)} (${clean(data.startDate)} to ${clean(data.endDate)})</em>.</p>`;

    html += `<p style="margin-bottom: 8px; font-size: 16px; text-align: justify; line-height: 1.5;">In this regard, we request you to allow our student <strong>${sal} ${clean(data.studentName)?.toUpperCase()}</strong> (Admission No. <strong>${clean(data.admissionNo)}</strong>), Course <strong>${clean(data.programme)}</strong> (Batch <strong>${clean(data.batch)}</strong>) to complete Internship by assigning project work pertinent to the stream pursued, in your valued establishment.</p>`;
    
    if (lorBacklogSentence) {
      html += `<p style="margin-bottom: 8px; font-size: 16px; text-align: justify; line-height: 1.5;">${lorBacklogSentence}</p>`;
    }

    html += `<p style="margin-bottom: 8px; font-size: 16px;">Thanking you in advance.</p>`;
  }

  html += `<div style="font-size: 16px; line-height: 1.4;">
    <p style="margin: 0;"><strong>Regards,</strong></p>
    <br/>
    <p style="margin: 0;"><strong>Head-Corporate & Industry Outreach</strong></p>
    <p style="margin: 0;">School of Management</p>
    <p style="margin: 0;">Northbridge Institute,</p>
    <p style="margin: 0; margin-bottom: 15px;">Greater Noida</p>
    <p style="font-size: 12px; color: #555;">(This is a computer-generated letter and does not require a physical signature)</p>
  </div></div>`;

  return html;
};

interface Certificate {
  id: string;
  type: string;
  referenceNumber: string;
  studentName: string;
  admissionNo: string;
  studentEmail: string | null;
  programme: string;
  batch: string;
  companyName: string;
  companyAddress: string;
  customContent: string | null;
  emailStatusStudent: string | null;
  emailStatusManager: string | null;
}

function escapeHtml(unsafe: string) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getDefaultEmailContent(cert: Certificate) {
  const name = cert.studentName || 'Student';
  const admNo = cert.admissionNo || '';
  const prog = cert.programme || '';
  const batch = cert.batch || '';

  let subject: string;
  let htmlBody: string;

  if (cert.type === 'NOC') {
    subject = `No Objection Certificate — ${name} (${admNo}), ${prog} (${batch})`;
    htmlBody = `
<p>Dear Sir/Madam,</p>
<p><br></p>
<p>At the outset, we would like to express our sincere gratitude for providing our students with the opportunity to undertake their summer internship under your esteemed guidance and mentorship.</p>
<p><br></p>
<p>Please find attached the No Objection Certificate (NOC) issued by Northbridge Institute for the following student: <strong>${escapeHtml(name)} (Admission No. ${escapeHtml(admNo)}, ${escapeHtml(prog)} (${escapeHtml(batch)}))</strong></p>
<p><br></p>
<p>We appreciate your support in facilitating their learning and professional development. Should you require any additional information or documentation, please feel free to contact us.</p>
<p><br></p>
<p>Thank you for your continued cooperation.</p>
<p><br></p>
<p>Best Regards!<br>
<strong>Corporate &amp; Industry Outreach</strong><br>
School of Management<br>
<strong><span style="color: #990000;">Northbridge Institute</span></strong><br>
&#9993;&#65039; <a href="mailto:internships@northbridge.demo" style="color: #0563C1;">internships@northbridge.demo</a><br>
&#127104; <a href="https://www.northbridge.demo" style="color: #0563C1;">www.northbridge.demo</a></p>
    `;
  } else {
    // LOR
    subject = `Letter of Recommendation for Internship ${name}_${admNo}, ${prog} (${batch})`;
    htmlBody = `
<p>Dear Sir/Madam,</p>
<p><br></p>
<p>At the outset, we would like to express our sincere gratitude for providing our students with the opportunity to undertake their summer internship under your esteemed guidance and mentorship.</p>
<p><br></p>
<p>Please find attached the Letter of Recommendation for Internship issued by Northbridge Institute for the following student: <strong>${escapeHtml(name)} (Admission No. ${escapeHtml(admNo)}), ${escapeHtml(prog)} (${escapeHtml(batch)})</strong></p>
<p><br></p>
<p>We appreciate your support in facilitating their learning and professional development. Should you require any additional information or documentation, please feel free to contact us.</p>
<p><br></p>
<p>Thank you for your continued cooperation.</p>
<p><br></p>
<p>Best Regards!<br>
<strong>Corporate &amp; Industry Outreach</strong><br>
School of Management<br>
<strong><span style="color: #990000;">Northbridge Institute</span></strong><br>
&#9993;&#65039; <a href="mailto:internships@northbridge.demo" style="color: #0563C1;">internships@northbridge.demo</a><br>
&#127104; <a href="https://www.northbridge.demo" style="color: #0563C1;">www.northbridge.demo</a></p>
    `;
  }

  return { subject, htmlBody: htmlBody.trim().replace(/^\s+/gm, '') };
}

function CertificateEditorModal({ certificate, onClose, onSaved }: { certificate: any, onClose: () => void, onSaved: () => void }) {
  const [content, setContent] = useState('');
  const [isCancelled, setIsCancelled] = useState(certificate.isCancelled || false);
  const [isSaving, setIsSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (certificate.customContent) {
      setContent(certificate.customContent);
    } else {
      setContent(generateSharedHTML(certificate));
    }
  }, [certificate]);

  const handleSaveAndDownload = async () => {
    if (!containerRef.current) return;
    setIsSaving(true);
    
    try {
      // Save content to DB and generate PDF synchronously on the server
      const res = await authFetch('/api/certificates/' + certificate.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customContent: content, isCancelled })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.message || 'Failed to generate PDF');
      }

      onSaved();
      
      if (data.pdfBase64) {
        // Trigger automatic download
        const link = document.createElement('a');
        link.href = data.pdfBase64;
        const safeName = (certificate.studentName || 'Student').replace(/\s+/g, '_');
        const safeAdm = (certificate.admissionNo || 'Adm').replace(/\s+/g, '_');
        link.download = `${safeName}_${safeAdm}_${certificate.type}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        alert('Certificate successfully generated and downloaded!');
      } else {
        alert('Certificate content saved, but PDF data was missing from response.');
      }
    } catch (err: any) {
      console.error('Failed to save certificate', err);
      alert(err.message || 'Error saving certificate and generating PDF.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center overflow-auto p-4">
      <div className="bg-gray-100 flex flex-col rounded shadow-2xl overflow-hidden max-h-full">
        
        {/* Header bar */}
        <div className="flex justify-between items-center p-4 bg-white border-b shrink-0">
          <h2 className="font-bold text-lg">Visual Editor: {certificate.type}</h2>
          <div className="flex gap-4 items-center">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-1.5 rounded hover:bg-red-100 transition-colors select-none">
              <input
                type="checkbox"
                checked={isCancelled}
                onChange={(e) => setIsCancelled(e.target.checked)}
                className="w-4 h-4 text-red-600 rounded focus:ring-red-500 cursor-pointer"
              />
              Cancel Certificate
            </label>
            <Button onClick={onClose} variant="outline">Cancel</Button>
            <Button onClick={handleSaveAndDownload} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save & Download PDF'}
            </Button>
          </div>
        </div>

        {/* Editor Area (A4 Scaled wrapper) */}
        <div className="p-8 overflow-auto flex justify-center bg-gray-200 flex-1">
          {/* Exact A4 dimensions at 96 DPI */}
          <div 
            ref={containerRef}
            className="relative bg-white shadow-lg overflow-hidden" 
            style={{ 
              width: '794px', 
              height: '1123px',
              backgroundImage: 'url(/letterhead-bg.svg)',
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'center',
              fontFamily: '"Times New Roman", Times, serif'
            }}
          >
            {/* The editable body. Adjust padding to match the letterhead white space */}
            <div 
              contentEditable 
              suppressContentEditableWarning
              onBlur={(e) => setContent(e.currentTarget.innerHTML)}
              style={{
                position: 'absolute',
                top: '180px', // Match Word template top margin
                bottom: '120px', // Match Word template bottom margin
                left: '90px', // Match Word template left margin
                right: '90px', // Match Word template right margin
                outline: 'none',
                overflow: 'hidden'
              }}
              dangerouslySetInnerHTML={{ __html: content }}
            />
            
            {/* Cancelled Watermark Overlay */}
            {isCancelled && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <img 
                  src="/Cancelled.png" 
                  alt="Cancelled Watermark" 
                  className="max-w-[70%] max-h-[70%] object-contain opacity-35"
                />
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

function EmailEditorModal({ cert, onClose, onSend, isEmailing }: { cert: any, onClose: () => void, onSend: (subject: string, body: string, toOverride: string, ccOverride: string) => void, isEmailing: boolean }) {
  const defaults = getDefaultEmailContent(cert);
  const [subject, setSubject] = useState(defaults.subject);
  const [htmlBody, setHtmlBody] = useState(defaults.htmlBody);
  
  // Calculate initial to/cc based on backend logic if not explicitly saved
  const calcTo = cert.managerEmail ? cert.managerEmail : (cert.studentEmail || '');
  const calcCc = cert.managerEmail ? `internships@northbridge.demo, ${cert.studentEmail || ''}` : 'internships@northbridge.demo';
  
  const [toEmail, setToEmail] = useState(cert.sendToEmail !== null && cert.sendToEmail !== undefined ? cert.sendToEmail : calcTo);
  const [ccEmail, setCcEmail] = useState(cert.sendCcEmail !== null && cert.sendCcEmail !== undefined ? cert.sendCcEmail : calcCc);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl flex flex-col max-h-[90vh]">
        <div className="p-4 border-b flex justify-between items-center bg-gray-50">
          <h2 className="text-xl font-bold">Edit Email: {cert.studentName}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl leading-none">&times;</button>
        </div>
        
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">To (Comma-separated)</label>
              <Input 
                value={toEmail} 
                onChange={e => setToEmail(e.target.value)} 
                className="w-full"
                placeholder="recipient@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">CC (Comma-separated)</label>
              <Input 
                value={ccEmail} 
                onChange={e => setCcEmail(e.target.value)} 
                className="w-full"
                placeholder="cc@example.com"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Subject</label>
            <Input 
              value={subject} 
              onChange={e => setSubject(e.target.value)} 
              className="w-full font-semibold"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Email Body</label>
            <p className="text-xs text-gray-500 mb-2">The standard Times New Roman styling will be applied automatically when sent.</p>
            <div className="bg-white border rounded">
              <ReactQuill 
                theme="snow" 
                value={htmlBody} 
                onChange={setHtmlBody} 
                style={{ height: '300px', marginBottom: '40px' }}
                modules={{
                  toolbar: [
                    ['bold', 'italic', 'underline', 'strike'],
                    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                    ['clean']
                  ]
                }}
              />
            </div>
          </div>
        </div>

        <div className="p-4 border-t bg-gray-50 flex justify-end gap-3 rounded-b-lg">
          <Button variant="outline" onClick={onClose} disabled={isEmailing}>Cancel</Button>
          <Button onClick={() => onSend(subject, htmlBody, toEmail, ccEmail)} disabled={isEmailing}>
            {isEmailing ? 'Sending...' : 'Send Email'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function CertificatesManager() {
  const [activeSubTab, setActiveSubTab] = useState<'generate' | 'list' | 'master'>('generate');
  const [editingCert, setEditingCert] = useState<any>(null);

  return (
    <div className="flex flex-col h-full bg-white animate-in fade-in duration-300">
      {editingCert && (
        <CertificateEditorModal 
          certificate={editingCert} 
          onClose={() => setEditingCert(null)}
          onSaved={() => {
            // Modal handles PDF generation on its own upon saving.
            setEditingCert(null);
          }}
        />
      )}
      <div className="flex space-x-1 border-b border-gray-200 bg-gray-50 px-2 pt-2">
        <button
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
            activeSubTab === 'generate' ? 'bg-white text-[#B21B1C] border-t border-l border-r border-gray-200' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
          }`}
          onClick={() => setActiveSubTab('generate')}
        >
          Generate Certificates
        </button>
        <button
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
            activeSubTab === 'list' ? 'bg-white text-[#B21B1C] border-t border-l border-r border-gray-200' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
          }`}
          onClick={() => setActiveSubTab('list')}
        >
          Generated Certificates
        </button>
        <button
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
            activeSubTab === 'master' ? 'bg-white text-[#B21B1C] border-t border-l border-r border-gray-200' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
          }`}
          onClick={() => setActiveSubTab('master')}
        >
          Master Data & Sequences
        </button>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        {activeSubTab === 'generate' && <GenerateCertificates onEdit={setEditingCert} />}
        {activeSubTab === 'list' && <CertificateList onEdit={setEditingCert} />}
        {activeSubTab === 'master' && <MasterDataManagement />}
      </div>
    </div>
  );
}

function GenerateCertificates({ onEdit }: { onEdit: (cert: any) => void }) {
  const [certType, setCertType] = useState<'NOC' | 'LOR'>('NOC');
  
  // Master data for dropdowns
  const [programmes, setProgrammes] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);

  const [studentName, setStudentName] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerEmail, setManagerEmail] = useState('');
  const [gender, setGender] = useState('Male');
  const [programme, setProgramme] = useState('');
  const [batch, setBatch] = useState('');
  
  // NOC specifics
  const [semester, setSemester] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [designation, setDesignation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [backlogs, setBacklogs] = useState<{semester: string, count: number}[]>([]);
  
  // LOR specifics
  const [duration, setDuration] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    fetchMasterData();
  }, []);

  const fetchMasterData = async () => {
    try {
      const [progRes, batchRes, semRes] = await Promise.all([
        authFetch('/api/certificates/programmes'),
        authFetch('/api/certificates/batches'),
        authFetch('/api/certificates/semesters')
      ]);
      const p = await progRes.json();
      const b = await batchRes.json();
      const s = await semRes.json();
      if (p.success) setProgrammes(p.data);
      if (b.success) setBatches(b.data);
      if (s.success) setSemesters(s.data);
    } catch (err) {
      console.error('Failed to load master data', err);
    }
  };

  const handleBulkUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const csvText = event.target?.result;
      if (typeof csvText !== 'string') return;
      
      const lines = csvText.split('\n').filter(l => l.trim() !== '');
      if (lines.length < 2) return alert('CSV must have at least a header and one data row.');
      
      const parseCSVRow = (text: string) => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let char of text) {
          if (char === '"') inQuotes = !inQuotes;
          else if (char === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
          else current += char;
        }
        result.push(current.trim());
        return result.map(s => s.replace(/^"|"$/g, '').trim());
      };

      const headers = parseCSVRow(lines[0]).map(h => h.toLowerCase());
      const payloadCerts = [];
      
      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVRow(lines[i]);
        const rowObj: any = {};
        headers.forEach((h, index) => {
          rowObj[h] = values[index];
        });

        if (!rowObj['student name'] || !rowObj['admission no']) continue;

        let parsedBacklogs: {semester: string, count: number}[] = [];
        if (rowObj['backlogs']) {
          const parts = rowObj['backlogs'].split(/[,;]/);
          parts.forEach((p: string) => {
            const [sem, count] = p.split(':');
            if (sem && count) {
              parsedBacklogs.push({ semester: sem.trim(), count: parseInt(count.trim()) || 1 });
            }
          });
        }

        payloadCerts.push({
          type: certType,
          studentName: rowObj['student name'],
          admissionNo: rowObj['admission no'],
          studentEmail: rowObj['student email'] || '',
          managerName: rowObj['manager name'] || '',
          managerEmail: rowObj['manager email'] || '',
          gender: rowObj['gender'] || 'Male',
          programme: rowObj['programme'] || '',
          batch: rowObj['batch'] || '',
          semester: certType === 'NOC' ? rowObj['semester'] : null,
          companyName: rowObj['company name'] || '',
          companyAddress: rowObj['company address'] || '',
          designation: certType === 'NOC' ? rowObj['designation'] : null,
          startDate: rowObj['start date'] || '',
          endDate: rowObj['end date'] || '',
          backlogCount: parsedBacklogs.reduce((s, b) => s + b.count, 0),
          backlogSemesters: JSON.stringify(parsedBacklogs),
          duration: certType === 'LOR' ? rowObj['duration'] : null
        });
      }

      if (payloadCerts.length === 0) return alert('No valid rows found.');

      setIsGenerating(true);
      try {
        const res = await authFetch('/api/certificates/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ certificates: payloadCerts })
        });
        const result = await res.json();
        if (result.success) {
          alert(`Successfully generated ${result.data.length} certificates. You can view/download them from the 'Generated Certificates' tab.`);
        } else {
          alert(result.message || 'Bulk generation failed');
        }
      } catch(err) {
        console.error(err);
        alert('Error during bulk generation');
      } finally {
        setIsGenerating(false);
      }
    };
    reader.readAsText(file);
  };

  const handleGenerateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    try {
      const payload = {
        type: certType,
        studentName, admissionNo, studentEmail, managerName, managerEmail, gender, programme, batch,
        semester: certType === 'NOC' ? semester : null,
        companyName, companyAddress, designation: certType === 'NOC' ? designation : null,
        startDate, endDate,
        backlogCount: backlogs.reduce((sum, b) => sum + b.count, 0),
        backlogSemesters: JSON.stringify(backlogs),
        duration: certType === 'LOR' ? duration : null
      };
      
      const res = await authFetch('/api/certificates/single', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json();
      if (result.success) {
        onEdit(result.data);
      } else {
        alert(result.message || 'Generation failed');
      }
    } catch (err) {
      console.error(err);
      alert('Error generating certificate');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadSampleCSV = () => {
    const isNOC = certType === 'NOC';
    
    const headers = [
      'Student Name', 'Admission No', 'Gender', 'Student Email', 'Manager Name', 'Manager Email', 'Programme', 'Batch',
      'Company Name', 'Company Address', 'Start Date', 'End Date'
    ];
    if (isNOC) {
      headers.push('Semester', 'Designation', 'Backlogs');
    } else {
      headers.push('Duration', 'Backlogs');
    }

    const sampleProg = programmes.length > 0 ? programmes[0].name : 'MBA Dual Specialization';
    const sampleBatch = batches.length > 0 ? batches[0].name : '2024-26';
    const sampleSem = semesters.length > 0 ? semesters[0].name : '3rd Semester';

    const row = [
      'John Doe', '24GSOB1010001', 'Male', 'student@example.com', 'Jane Smith', 'manager@company.com', sampleProg, sampleBatch,
      'Tech Corp', '123 Tech Park, Delhi', '01-08-2026', '31-10-2026'
    ];
    if (isNOC) {
      row.push(sampleSem, 'Marketing Intern', '1st: 1, 2nd: 2');
    } else {
      row.push('3 Months', '1st: 1, 2nd: 2');
    }

    const csvContent = [
      headers.join(','),
      row.map(val => `"${val}"`).join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `sample_${certType}_bulk.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <button onClick={() => setCertType('NOC')} className={`px-4 py-2 border rounded ${certType === 'NOC' ? 'bg-[#B21B1C] text-white' : 'bg-white'}`}>NOC</button>
        <button onClick={() => setCertType('LOR')} className={`px-4 py-2 border rounded ${certType === 'LOR' ? 'bg-[#B21B1C] text-white' : 'bg-white'}`}>LOR</button>
      </div>

      <form onSubmit={handleGenerateSingle} className="bg-white border rounded-lg p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <h3 className="col-span-1 md:col-span-2 text-lg font-bold">Generate Single {certType}</h3>
        
        <div><label className="text-xs font-bold">Student Name</label><Input value={studentName} onChange={e => setStudentName(e.target.value)} required /></div>
        <div><label className="text-xs font-bold">Admission No</label><Input value={admissionNo} onChange={e => setAdmissionNo(e.target.value)} required /></div>
        <div><label className="text-xs font-bold">Student Email</label><Input type="email" value={studentEmail} onChange={e => setStudentEmail(e.target.value)} /></div>
        <div><label className="text-xs font-bold">Manager Name</label><Input value={managerName} onChange={e => setManagerName(e.target.value)} /></div>
        <div><label className="text-xs font-bold">Manager Email</label><Input type="email" value={managerEmail} onChange={e => setManagerEmail(e.target.value)} /></div>
        
        <div className="flex flex-col">
          <label className="text-xs font-bold">Gender</label>
          <Select 
            value={gender} 
            onChange={e => setGender(e.target.value)} 
            options={[
              { value: 'Male', label: 'Male' },
              { value: 'Female', label: 'Female' }
            ]}
          />
        </div>
        
        <div className="flex flex-col">
          <label className="text-xs font-bold">Programme</label>
          <Select 
            value={programme} 
            onChange={e => setProgramme(e.target.value)} 
            required 
            options={[
              { value: '', label: 'Select Programme' },
              ...programmes.map(p => ({ value: p.name, label: p.name }))
            ]}
          />
        </div>
        
        <div className="flex flex-col">
          <label className="text-xs font-bold">Batch</label>
          <Select 
            value={batch} 
            onChange={e => setBatch(e.target.value)} 
            required 
            options={[
              { value: '', label: 'Select Batch' },
              ...batches.map(b => ({ value: b.name, label: b.name }))
            ]}
          />
        </div>
        
        {certType === 'NOC' && (
          <div className="flex flex-col">
            <label className="text-xs font-bold">Semester Completed (e.g. 1st Semester)</label>
            <Select 
              value={semester} 
              onChange={e => setSemester(e.target.value)} 
              required 
              options={[
                { value: '', label: 'Select Semester' },
                ...semesters.map(s => ({ value: s.name, label: s.name }))
              ]}
            />
          </div>
        )}
        
        <div><label className="text-xs font-bold">Company Name</label><Input value={companyName} onChange={e => setCompanyName(e.target.value)} required /></div>
        <div><label className="text-xs font-bold">Company Address</label><Input value={companyAddress} onChange={e => setCompanyAddress(e.target.value)} required /></div>
        
        {certType === 'NOC' && (
          <div><label className="text-xs font-bold">Designation (Role)</label><Input value={designation} onChange={e => setDesignation(e.target.value)} required /></div>
        )}
        
        <div><label className="text-xs font-bold">Start Date</label><Input value={startDate} onChange={e => setStartDate(e.target.value)} required /></div>
        <div><label className="text-xs font-bold">End Date</label><Input value={endDate} onChange={e => setEndDate(e.target.value)} required /></div>
        
        {certType === 'LOR' && (
          <div><label className="text-xs font-bold">Duration (e.g. 4 - 5 Weeks)</label><Input value={duration} onChange={e => setDuration(e.target.value)} required /></div>
        )}
        
        <div className="col-span-1 md:col-span-2 border rounded p-4 bg-gray-50">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-bold">Backlogs (If any)</label>
              <button 
                type="button" 
                onClick={() => setBacklogs([...backlogs, { semester: '', count: 1 }])}
                className="px-3 py-1 bg-[#B21B1C] text-white text-xs rounded font-bold"
              >
                + Add Backlog
              </button>
            </div>
            {backlogs.length === 0 && <p className="text-xs text-gray-500">No backlogs added. (Default text will be generated)</p>}
            {backlogs.map((b, idx) => (
              <div key={idx} className="flex gap-2 items-center mb-2">
                <Input 
                  placeholder="Semester (e.g. 1st)" 
                  value={b.semester} 
                  onChange={e => {
                    const newB = [...backlogs];
                    newB[idx].semester = e.target.value;
                    setBacklogs(newB);
                  }}
                  required
                />
                <Input 
                  type="number" 
                  min="1" 
                  placeholder="Count"
                  value={b.count} 
                  onChange={e => {
                    const newB = [...backlogs];
                    newB[idx].count = Number(e.target.value);
                    setBacklogs(newB);
                  }}
                  required
                />
                <button 
                  type="button" 
                  onClick={() => setBacklogs(backlogs.filter((_, i) => i !== idx))}
                  className="px-2 py-1 bg-red-100 text-red-600 rounded font-bold text-xs"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        
        <div className="col-span-1 md:col-span-2 mt-4">
          <Button type="submit" disabled={isGenerating}>{isGenerating ? 'Generating...' : 'Generate & Download'}</Button>
        </div>
      </form>

      {/* Basic Bulk Generation Info */}
      <div className="bg-white border rounded-lg p-6">
         <h3 className="text-lg font-bold">Bulk Generate via CSV</h3>
         <p className="text-sm text-gray-600 mt-2 mb-4">
           Upload a CSV file to generate multiple {certType} certificates at once.
           Ensure your CSV has the following headers: 
           <strong> Student Name, Admission No, Gender, Programme, Batch, Company Name, Company Address, Start Date, End Date</strong>
           {certType === 'NOC' ? <strong>, Semester, Designation, Backlog Count, Backlog Semesters</strong> : <strong>, Duration</strong>}
         </p>
         <div className="flex gap-4 items-center">
            <input type="file" accept=".csv" id="csv-upload" className="hidden" onChange={handleBulkUpload} />
            <label htmlFor="csv-upload" className="px-4 py-2 bg-[#B21B1C] border border-transparent text-white text-sm font-bold shadow-sm rounded-md cursor-pointer hover:bg-red-800 transition-colors">
              {isGenerating ? 'Processing...' : 'Upload CSV'}
            </label>
            <button onClick={downloadSampleCSV} className="px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-bold shadow-sm rounded-md hover:bg-gray-50 transition-colors">
              Download Sample CSV
            </button>
         </div>
      </div>
    </div>
  );
}

function CertificateList({ onEdit }: { onEdit: (cert: any) => void }) {
  const [certs, setCerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDownloading, setIsBulkDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [filterType, setFilterType] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isEmailing, setIsEmailing] = useState(false);
  const [emailProgress, setEmailProgress] = useState(0);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [activeEmailCert, setActiveEmailCert] = useState<Certificate | null>(null);

  const [editingRefId, setEditingRefId] = useState<string | null>(null);
  const [editingRefValue, setEditingRefValue] = useState<string>('');
  const [isSavingRef, setIsSavingRef] = useState<boolean>(false);

  const handleStartEditRef = (cert: Certificate) => {
    setEditingRefId(cert.id);
    setEditingRefValue(cert.referenceNumber || '');
  };

  const handleCancelEditRef = () => {
    setEditingRefId(null);
    setEditingRefValue('');
  };

  const handleSaveRef = async (cert: Certificate) => {
    const newRef = editingRefValue.trim();
    if (!newRef) {
      alert("Reference number cannot be empty.");
      return;
    }

    if (newRef === cert.referenceNumber) {
      handleCancelEditRef();
      return;
    }

    setIsSavingRef(true);
    try {
      let updatedCustomContent = cert.customContent;
      if (updatedCustomContent && cert.referenceNumber && cert.referenceNumber !== newRef) {
        updatedCustomContent = updatedCustomContent.replace(
          new RegExp(cert.referenceNumber.replace(/\//g, '\\/'), 'g'),
          newRef
        );
      }

      const payload: any = { referenceNumber: newRef };
      if (updatedCustomContent !== cert.customContent) {
        payload.customContent = updatedCustomContent;
      }

      const res = await authFetch(`/api/certificates/${cert.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        setCerts(prev => prev.map(item => item.id === cert.id ? { ...item, referenceNumber: newRef, customContent: updatedCustomContent } : item));
        handleCancelEditRef();
      } else {
        const msg = data.message || "";
        if (msg.includes("Unique constraint failed") || msg.includes("referenceNumber")) {
          alert(`The Reference Number "${newRef}" already exists for another certificate. Reference numbers must be unique.`);
        } else {
          alert(msg || "Failed to update reference number");
        }
      }
    } catch (err: any) {
      console.error("Error updating reference number:", err);
      const msg = err.message || "";
      if (msg.includes("Unique constraint failed") || msg.includes("referenceNumber")) {
        alert(`The Reference Number "${newRef}" already exists for another certificate. Reference numbers must be unique.`);
      } else {
        alert("Error updating reference number: " + (msg || "Unknown error"));
      }
    } finally {
      setIsSavingRef(false);
    }
  };

  const fetchCerts = async (currentPage = page) => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/certificates?page=${currentPage}&limit=50&type=${filterType}&search=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      if (data.success) {
        setCerts(data.data);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.total || 0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCerts();
    }, 300);
    return () => clearTimeout(timer);
  }, [page, filterType, searchQuery]);

  const handleDelete = async (id: string) => {
    if(!window.confirm("Delete this certificate record?")) return;
    try {
      await authFetch(`/api/certificates/${id}`, { method: 'DELETE' });
      fetchCerts();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    const allSelected = certs.every(c => selectedIds.has(c.id));
    
    if (allSelected && certs.length > 0) {
      const newSet = new Set(selectedIds);
      certs.forEach(c => newSet.delete(c.id));
      setSelectedIds(newSet);
    } else {
      const newSet = new Set(selectedIds);
      certs.forEach(c => newSet.add(c.id));
      setSelectedIds(newSet);
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await authFetch(`/api/certificates/export?type=${filterType}`);
      const data = await res.json();
      if (data.success && data.data.length > 0) {
        const headers = [
          'Type', 'Status', 'Reference Number', 'Student Name', 'Admission No', 'Gender', 'Programme', 'Batch',
          'Semester', 'Company Name', 'Company Address', 'Designation', 'Start Date', 'End Date',
          'Duration', 'Backlog Count', 'Backlog Semesters', 'To Email', 'CC Email', 'Date Created'
        ];

        const rows = data.data.map((c: any) => [
          c.type, c.isCancelled ? 'CANCELLED' : 'ACTIVE', c.referenceNumber, c.studentName, c.admissionNo, c.gender, c.programme, c.batch,
          c.semester || '', c.companyName || '', c.companyAddress || '', c.designation || '', c.startDate || '', c.endDate || '',
          c.duration || '', c.backlogCount?.toString() || '0', c.backlogSemesters || '', 
          c.sendToEmail || '', c.sendCcEmail || '', 
          new Date(c.createdAt).toLocaleDateString()
        ]);

        const csvContent = [
          headers.join(','),
          ...rows.map((row: any) => row.map((val: any) => `"${(val || '').toString().replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `certificates_export.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        alert('No certificates found to export.');
      }
    } catch (e) {
      console.error(e);
      alert('Error exporting CSV.');
    }
  };

  const handleBulkDownload = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkDownloading(true);

    try {
      const idsArray = Array.from(selectedIds);
      const resDetails = await authFetch('/api/certificates/bulk-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: idsArray })
      });
      const dataDetails = await resDetails.json();
      if (!dataDetails.success) throw new Error(dataDetails.message || 'Failed to fetch bulk details');
      const fullCerts = dataDetails.data;

      const zip = new JSZip();
      
      const wrapper = document.createElement('div');
      wrapper.style.position = 'absolute';
      wrapper.style.left = '-9999px';
      wrapper.style.top = '0';
      wrapper.style.zIndex = '-999';
      document.body.appendChild(wrapper);

      for (let i = 0; i < idsArray.length; i++) {
        const id = idsArray[i];
        const cert = fullCerts.find((c: any) => c.id === id);
        if (!cert) continue;

        const container = document.createElement('div');
        container.style.width = '794px';
        container.style.height = '1123px';
        container.style.position = 'relative';
        container.style.backgroundImage = 'url(/letterhead-bg.svg)';
        container.style.backgroundSize = '100% 100%';
        container.style.backgroundRepeat = 'no-repeat';
        container.style.backgroundPosition = 'center';
        container.style.fontFamily = '"Times New Roman", Times, serif';
        container.style.backgroundColor = 'white';
        
        const contentDiv = document.createElement('div');
        contentDiv.style.position = 'absolute';
        contentDiv.style.top = '180px';
        contentDiv.style.bottom = '120px';
        contentDiv.style.left = '90px';
        contentDiv.style.right = '90px';
        
        contentDiv.innerHTML = cert.customContent || generateSharedHTML(cert);
        container.appendChild(contentDiv);
        wrapper.appendChild(container);

        const canvas = await html2canvas(container, { scale: 2, useCORS: true });
        const imgData = canvas.toDataURL('image/jpeg', 0.7);
        
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [794, 1123] });
        pdf.addImage(imgData, 'JPEG', 0, 0, 794, 1123);
        const pdfBlob = pdf.output('blob');
        
        const safeName = (cert.studentName || 'Student').replace(/\s+/g, '_');
        const safeAdm = (cert.admissionNo || 'Adm').replace(/\s+/g, '_');
        zip.file(`${safeName}_${safeAdm}_${cert.type}.pdf`, pdfBlob);
        
        wrapper.removeChild(container);
        
        setDownloadProgress(i + 1);
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      document.body.removeChild(wrapper);

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      saveAs(zipBlob, 'Certificates_Bulk_Download.zip');

    } catch (err) {
      console.error('Bulk generation failed', err);
      alert('Error during bulk download.');
    } finally {
      setIsBulkDownloading(false);
      setDownloadProgress(0);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} certificates?`)) return;
    
    setIsBulkDeleting(true);
    try {
      const res = await authFetch('/api/certificates/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids: Array.from(selectedIds) })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedIds(new Set());
        fetchCerts();
      } else {
        alert(data.message || 'Error deleting certificates');
      }
    } catch (err) {
      console.error(err);
      alert('Error during bulk delete.');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const generatePDFBase64 = async (cert: any): Promise<string> => {
    const wrapper = document.createElement('div');
    wrapper.style.position = 'absolute';
    wrapper.style.left = '-9999px';
    wrapper.style.top = '0';
    wrapper.style.zIndex = '-999';
    document.body.appendChild(wrapper);

    const container = document.createElement('div');
    container.style.width = '794px';
    container.style.height = '1123px';
    container.style.position = 'relative';
    container.style.backgroundImage = 'url(/letterhead-bg.svg)';
    container.style.backgroundSize = '100% 100%';
    container.style.backgroundRepeat = 'no-repeat';
    container.style.backgroundPosition = 'center';
    container.style.fontFamily = '"Times New Roman", Times, serif';
    container.style.backgroundColor = 'white';
    
    const contentDiv = document.createElement('div');
    contentDiv.style.position = 'absolute';
    contentDiv.style.top = '180px';
    contentDiv.style.bottom = '120px';
    contentDiv.style.left = '90px';
    contentDiv.style.right = '90px';
    
    contentDiv.innerHTML = cert.customContent || generateSharedHTML(cert);
    container.appendChild(contentDiv);
    wrapper.appendChild(container);

    const canvas = await html2canvas(container, { scale: 2, useCORS: true });
    const imgData = canvas.toDataURL('image/jpeg', 0.7);
    
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [794, 1123] });
    pdf.addImage(imgData, 'JPEG', 0, 0, 794, 1123);
    const pdfBase64 = pdf.output('datauristring');
    
    document.body.removeChild(wrapper);
    return pdfBase64;
  };

  const handleOpenEmailModal = async (certId: string) => {
    const certPreview = certs.find(c => c.id === certId);
    if (!certPreview) return;
    if (!certPreview.studentEmail) return alert("Student email is missing.");
    
    setIsEmailing(true);
    try {
      const res = await authFetch(`/api/certificates/${certId}`);
      const data = await res.json();
      if (data.success) {
        setActiveEmailCert(data.data);
        setEmailModalOpen(true);
      } else {
        alert("Failed to load full certificate details");
      }
    } catch(e) {
      console.error(e);
      alert("Error loading certificate");
    } finally {
      setIsEmailing(false);
    }
  };

  const handleSendEmail = async (subject: string, htmlBody: string, toOverride: string, ccOverride: string) => {
    if (!activeEmailCert) return;
    const certId = activeEmailCert.id;
    
    setIsEmailing(true);
    try {
      const pdfBase64 = await generatePDFBase64(activeEmailCert);
      const res = await authFetch(`/api/certificates/${certId}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          pdfBase64,
          subjectOverride: subject,
          htmlBodyOverride: htmlBody,
          toOverride,
          ccOverride
        })
      });
      const data = await res.json();
      if (data.success) {
        alert("Email sent successfully!");
        fetchCerts(); 
        setEmailModalOpen(false);
      } else {
        alert(data.message || "Failed to send email");
        fetchCerts();
      }
    } catch(err) {
      console.error(err);
      alert("Error sending email");
    } finally {
      setIsEmailing(false);
    }
  };

  const handleBulkEmail = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Do you really want to go ahead and send ${selectedIds.size} emails?`)) return;
    
    setIsEmailing(true);
    setEmailProgress(0);
    
    let successCount = 0;
    let failCount = 0;
    const failedCerts: string[] = [];
    const idsArray = Array.from(selectedIds);

    try {
      const resDetails = await authFetch('/api/certificates/bulk-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: idsArray })
      });
      const dataDetails = await resDetails.json();
      if (!dataDetails.success) throw new Error(dataDetails.message || 'Failed to fetch bulk details');
      const fullCerts = dataDetails.data;

      for (let i = 0; i < idsArray.length; i++) {
        const cert = fullCerts.find((c: any) => c.id === idsArray[i]);
        if (!cert) continue;
        if (!cert.studentEmail) { 
          failCount++; 
          failedCerts.push(`${cert.referenceNumber} (${cert.studentName}) - Missing Student Email`);
          continue; 
        }

        try {
          const pdfBase64 = await generatePDFBase64(cert);
          const res = await authFetch(`/api/certificates/${cert.id}/email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pdfBase64 })
          });
          const data = await res.json();
          if (data.success) {
            successCount++;
          } else {
            failCount++;
            failedCerts.push(`${cert.referenceNumber} (${cert.studentName}) - API Error`);
          }
        } catch (err) {
          console.error(err);
          failCount++;
          failedCerts.push(`${cert.referenceNumber} (${cert.studentName}) - Request Failed`);
        }
        setEmailProgress(Math.round(((i + 1) / idsArray.length) * 100));
      }
    } catch (err) {
      console.error(err);
      alert('Error during bulk email fetching.');
    } finally {
      setIsEmailing(false);
      setEmailProgress(0);
      fetchCerts();
      
      let resultMsg = `Bulk email complete!\nSuccess: ${successCount}\nFailed: ${failCount}`;
      if (failedCerts.length > 0) {
        resultMsg += `\n\nFailed Entries:\n` + failedCerts.join('\n');
      }
      alert(resultMsg);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-4">
          <h3 className="text-lg font-bold">Generated Certificates ({totalCount})</h3>
          <input
            type="text"
            placeholder="Search student, company, adm no, ref no..."
            className="border rounded p-1 text-sm w-64"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
          />
          <select 
            className="border rounded p-1 text-sm"
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Types</option>
            <option value="NOC">NOC</option>
            <option value="LOR">LOR</option>
          </select>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={handleExportCSV}
            variant="outline"
          >
            Export to Excel/CSV
          </Button>
          <Button 
            disabled={selectedIds.size === 0 || isBulkDownloading || isBulkDeleting} 
            onClick={handleBulkDownload}
          >
            {isBulkDownloading ? `Processing ${downloadProgress}/${selectedIds.size}...` : `Download Selected (${selectedIds.size})`}
          </Button>
          <Button 
            disabled={selectedIds.size === 0 || isBulkDownloading || isBulkDeleting} 
            onClick={handleBulkDelete}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {isBulkDeleting ? 'Deleting...' : `Delete Selected (${selectedIds.size})`}
          </Button>
          {/* Hidden Bulk Email Button */}
          {false && (
            <Button 
              disabled={selectedIds.size === 0 || isEmailing || isBulkDownloading || isBulkDeleting} 
              onClick={handleBulkEmail}
              className="bg-blue-600 hover:bg-blue-700 text-white hidden"
            >
              {isEmailing ? `Emailing ${emailProgress}/${selectedIds.size}...` : `Bulk Email`}
            </Button>
          )}
        </div>
      </div>

      {loading ? <p>Loading...</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border">
            <thead className="bg-gray-100 border-b">
              <tr>
                <th className="p-2 w-10">
                  <input 
                    type="checkbox" 
                    checked={certs.length > 0 && certs.every(c => selectedIds.has(c.id))}
                    onChange={toggleSelectAll} 
                  />
                </th>
                <th className="p-2">Type</th>
                <th className="p-2">Ref No</th>
                <th className="p-2">Student</th>
                <th className="p-2">Admission No</th>
                <th className="p-2">Company</th>
                <th className="p-2">Email Status</th>
                <th className="p-2">Date Created</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {certs.map((c, i) => (
                <tr key={c.id} className="border-b hover:bg-gray-50">
                  <td className="p-2">
                    <input 
                      type="checkbox" 
                      checked={selectedIds.has(c.id)}
                      onChange={() => toggleSelect(c.id)} 
                    />
                  </td>
                <td className="p-2 font-bold flex items-center gap-1.5">
                  {c.type}
                  {c.isCancelled && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 uppercase tracking-wide">
                      Cancelled
                    </span>
                  )}
                </td>
                <td className="p-2 font-mono text-sm">
                  {editingRefId === c.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingRefValue}
                        onChange={(e) => setEditingRefValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRef(c);
                          if (e.key === 'Escape') handleCancelEditRef();
                        }}
                        autoFocus
                        disabled={isSavingRef}
                        className="px-1.5 py-0.5 border border-blue-500 rounded text-xs w-48 focus:outline-none font-mono font-semibold text-gray-900 bg-white"
                      />
                      <button
                        onClick={() => handleSaveRef(c)}
                        disabled={isSavingRef}
                        className="text-green-600 hover:text-green-800 p-0.5 font-bold text-xs"
                        title="Save"
                      >
                        ✓
                      </button>
                      <button
                        onClick={handleCancelEditRef}
                        disabled={isSavingRef}
                        className="text-red-500 hover:text-red-700 p-0.5 font-bold text-xs"
                        title="Cancel"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div 
                      className="group flex items-center gap-1 cursor-pointer hover:bg-blue-50 hover:text-blue-700 p-1 rounded transition-colors inline-block"
                      onClick={() => handleStartEditRef(c)}
                      title="Click to edit Ref No"
                    >
                      <span>{c.referenceNumber}</span>
                      <span className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-blue-600 text-xs">✏️</span>
                    </div>
                  )}
                </td>
                <td className="p-2">{c.studentName}</td>
                <td className="p-2">{c.admissionNo}</td>
                <td className="p-2">{c.companyName}</td>
                <td className="p-2 text-xs space-y-1">
                  <div>
                    <span className="font-semibold text-gray-500">Student:</span> 
                    <span className={`ml-1 px-1.5 py-0.5 rounded ${c.emailStatusStudent === 'SENT' ? 'bg-green-100 text-green-800' : c.emailStatusStudent === 'FAILED' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {c.emailStatusStudent || 'PENDING'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-500">Manager:</span> 
                    <span className={`ml-1 px-1.5 py-0.5 rounded ${c.emailStatusManager === 'SENT' ? 'bg-green-100 text-green-800' : c.emailStatusManager === 'FAILED' ? 'bg-red-100 text-red-800' : c.emailStatusManager === 'NOT_AVAILABLE' ? 'bg-gray-100 text-gray-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {c.emailStatusManager || 'PENDING'}
                    </span>
                  </div>
                </td>
                <td className="p-2">{new Date(c.createdAt).toLocaleDateString()}</td>
                <td className="p-2">
                  <div className="flex gap-2">
                    <button 
                      onClick={async () => {
                        try {
                          const res = await authFetch(`/api/certificates/${c.id}`);
                          const data = await res.json();
                          if (data.success) onEdit(data.data);
                          else alert("Failed to load full certificate details");
                        } catch (e) {
                          console.error(e);
                          alert("Error loading certificate");
                        }
                      }} 
                      className="text-blue-600 hover:underline"
                    >
                      Edit/Download
                    </button>
                    <button onClick={() => handleOpenEmailModal(c.id)} disabled={isEmailing} className="text-indigo-600 hover:underline disabled:opacity-50">Email</button>
                    <button onClick={() => handleDelete(c.id)} className="text-red-500 hover:underline">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
              {certs.length === 0 && <tr><td colSpan={8} className="p-4 text-center">No certificates found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {!loading && totalPages > 1 && (
        <div className="flex justify-between items-center mt-4 p-4 border rounded bg-gray-50">
          <div className="text-sm text-gray-700">
            Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalCount} total)
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              disabled={page === 1} 
              onClick={() => setPage(p => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button 
              variant="outline" 
              disabled={page === totalPages} 
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      {emailModalOpen && activeEmailCert && (
        <EmailEditorModal
          cert={activeEmailCert}
          isEmailing={isEmailing}
          onClose={() => setEmailModalOpen(false)}
          onSend={handleSendEmail}
        />
      )}
    </div>
  );
}

function MasterDataManagement() {
  const [programmes, setProgrammes] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  
  const [newProg, setNewProg] = useState('');
  const [newBatch, setNewBatch] = useState('');
  const [newSem, setNewSem] = useState('');
  
  const [globalSeq, setGlobalSeq] = useState<number>(1);

  useEffect(() => {
    fetchMasterData();
    fetchSeqs();
  }, []);

  const fetchMasterData = async () => {
    try {
      const [progRes, batchRes, semRes] = await Promise.all([
        authFetch('/api/certificates/programmes'),
        authFetch('/api/certificates/batches'),
        authFetch('/api/certificates/semesters')
      ]);
      const p = await progRes.json();
      const b = await batchRes.json();
      const s = await semRes.json();
      if (p.success) setProgrammes(p.data);
      if (b.success) setBatches(b.data);
      if (s.success) setSemesters(s.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSeqs = async () => {
    try {
       const res = await authFetch('/api/certificates/sequence'); // Will return GLOBAL because we hardcoded it in backend
       const data = await res.json();
       if(data.success) setGlobalSeq(data.nextSerial);
    } catch(e) {}
  };

  const handleAdd = async (endpoint: string, name: string, resetFn: () => void) => {
    if (!name) return;
    await authFetch(`/api/certificates/${endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name })
    });
    resetFn();
    fetchMasterData();
  };

  const handleDelete = async (endpoint: string, id: number) => {
    if (!window.confirm('Are you sure you want to delete this entry?')) return;
    await authFetch(`/api/certificates/${endpoint}/${id}`, { method: 'DELETE' });
    fetchMasterData();
  };

  const handleEdit = async (endpoint: string, id: number, currentName: string) => {
    const newName = window.prompt(`Edit value:`, currentName);
    if (!newName || newName === currentName) return;
    
    try {
      await authFetch(`/api/certificates/${endpoint}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName })
      });
      fetchMasterData();
    } catch (err) {
      console.error(err);
      alert('Failed to update.');
    }
  };

  const handleUpdateSeq = async (nextSerial: number) => {
    const res = await authFetch('/api/certificates/sequence', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nextSerial: Number(nextSerial) })
    });
    const result = await res.json();
    if(result.success) {
      alert(`Global sequence updated successfully`);
      fetchSeqs();
    } else {
      alert(result.message);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      {/* Sequence Settings */}
      <div className="bg-white p-6 border rounded-lg md:col-span-2">
         <h3 className="font-bold mb-4">Global Sequence Start Number</h3>
         <div className="flex gap-8 items-center flex-wrap">
           <div className="flex items-center gap-2">
             <label className="text-sm font-bold">Next Serial:</label>
             <Input type="number" value={globalSeq} onChange={e => setGlobalSeq(Number(e.target.value))} className="w-24" />
             <Button onClick={() => handleUpdateSeq(globalSeq)}>Save</Button>
           </div>
           <Button 
             variant="outline"
             onClick={async () => {
               if (!window.confirm('This will resequence ALL certificates (1,2,3...) based on creation date and update their reference numbers. Continue?')) return;
               try {
                 const res = await authFetch('/api/certificates/resequence', { method: 'POST' });
                 const data = await res.json();
                 if (data.success) {
                   alert(`Resequenced successfully! Next serial: ${data.nextSerial}`);
                   fetchSeqs();
                 } else {
                   alert(data.message || 'Resequence failed');
                 }
               } catch (err) {
                 console.error(err);
                 alert('Error during resequencing');
               }
             }}
           >
             Resequence All Certificates
           </Button>
           <p className="text-xs text-gray-500 w-full mt-1">Serial numbers auto-adjust on deletion. Use "Resequence" to fix gaps in existing data.</p>
         </div>
      </div>

      <div className="bg-white p-6 border rounded-lg">
        <h3 className="font-bold mb-4">Programmes</h3>
        <div className="flex gap-2 mb-4">
          <Input value={newProg} onChange={e => setNewProg(e.target.value)} placeholder="e.g. BBA (Digital Marketing)" />
          <Button onClick={() => handleAdd('programmes', newProg, () => setNewProg(''))}>Add</Button>
        </div>
        <ul className="space-y-2 mt-4 max-h-64 overflow-y-auto pr-2 border-t pt-2">
          {programmes.map(p => (
            <li key={p.id} className="flex justify-between items-center text-sm border-b pb-2">
              <span className="font-medium text-gray-700">{p.name}</span>
              <div>
                <button onClick={() => handleEdit('programmes', p.id, p.name)} className="text-blue-600 hover:underline mr-3 font-semibold">Edit</button>
                <button onClick={() => handleDelete('programmes', p.id)} className="text-red-500 hover:underline font-semibold">Del</button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white p-6 border rounded-lg">
        <h3 className="font-bold mb-4">Batches</h3>
        <div className="flex gap-2 mb-4">
          <Input value={newBatch} onChange={e => setNewBatch(e.target.value)} placeholder="e.g. 2024-27" />
          <Button onClick={() => handleAdd('batches', newBatch, () => setNewBatch(''))}>Add</Button>
        </div>
        <ul className="space-y-2 mt-4 max-h-64 overflow-y-auto pr-2 border-t pt-2">
          {batches.map(p => (
            <li key={p.id} className="flex justify-between items-center text-sm border-b pb-2">
              <span className="font-medium text-gray-700">{p.name}</span>
              <div>
                <button onClick={() => handleEdit('batches', p.id, p.name)} className="text-blue-600 hover:underline mr-3 font-semibold">Edit</button>
                <button onClick={() => handleDelete('batches', p.id)} className="text-red-500 hover:underline font-semibold">Del</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      
      <div className="bg-white p-6 border rounded-lg">
        <h3 className="font-bold mb-4">Semesters (NOC only)</h3>
        <div className="flex gap-2 mb-4">
          <Input value={newSem} onChange={e => setNewSem(e.target.value)} placeholder="e.g. 3rd Semester" />
          <Button onClick={() => handleAdd('semesters', newSem, () => setNewSem(''))}>Add</Button>
        </div>
        <ul className="space-y-2 mt-4 max-h-64 overflow-y-auto pr-2 border-t pt-2">
          {semesters.map(p => (
            <li key={p.id} className="flex justify-between items-center text-sm border-b pb-2">
              <span className="font-medium text-gray-700">{p.name}</span>
              <div>
                <button onClick={() => handleEdit('semesters', p.id, p.name)} className="text-blue-600 hover:underline mr-3 font-semibold">Edit</button>
                <button onClick={() => handleDelete('semesters', p.id)} className="text-red-500 hover:underline font-semibold">Del</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
