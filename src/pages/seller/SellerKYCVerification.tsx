import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, FileCheck2, FileText, Loader2, ShieldCheck, UploadCloud, X } from 'lucide-react';
import { backend } from '../../lib/backendUnavailable';
import { useAuth } from '../../contexts/AuthContext';

type Step = 'tax' | 'address' | 'review';
type Identifier = { id: string; identifier_name: string; identifier_code: string | null; notes: string | null };
type UploadFile = { file: File; name: string };
const ACCEPT = '.jpg,.jpeg,.png,.webp,.pdf';
const MAX_SIZE = 10 * 1024 * 1024;

const stepFromPath = (path: string): Step => path.endsWith('/address') ? 'address' : path.endsWith('/review') ? 'review' : 'tax';

const FilePicker: React.FC<{title:string;subtitle:string;file:File|null;onChange:(file:File|null)=>void;optional?:boolean}> = ({title,subtitle,file,onChange,optional=false}) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
    <div className="flex items-start gap-3">
      <div className="rounded-lg bg-white p-2 text-violet-700 border border-slate-200"><UploadCloud size={20}/></div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-sm text-slate-800">{title} {optional && <span className="text-xs font-normal text-slate-400">(Optional)</span>}</p>
        <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        {file ? (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2">
            <span className="text-xs text-slate-700 truncate">{file.name}</span>
            <button type="button" onClick={()=>onChange(null)} className="text-slate-400 hover:text-red-600" aria-label="Remove file"><X size={16}/></button>
          </div>
        ) : (
          <label className="inline-flex mt-3 cursor-pointer items-center rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-violet-400">
            Choose file
            <input type="file" accept={ACCEPT} className="sr-only" onChange={e=>onChange(e.target.files?.[0] || null)}/>
          </label>
        )}
      </div>
    </div>
  </div>
);

export default function SellerKYCVerification() {
  const { user, currentAuthUser } = useAuth();
  const sellerId = user?.id || currentAuthUser?.userId || '';
  const location = useLocation();
  const navigate = useNavigate();
  const step = stepFromPath(location.pathname);
  const [countryId,setCountryId] = useState('');
  const [countryName,setCountryName] = useState('');
  const [identifiers,setIdentifiers] = useState<Identifier[]>([]);
  const [hasTax,setHasTax] = useState<boolean|null>(null);
  const [identifierId,setIdentifierId] = useState('');
  const [taxNumber,setTaxNumber] = useState('');
  const [taxCertificate,setTaxCertificate] = useState<File|null>(null);
  const [addressType,setAddressType] = useState('');
  const [addressFront,setAddressFront] = useState<File|null>(null);
  const [addressBack,setAddressBack] = useState<File|null>(null);
  const [accepted,setAccepted] = useState(false);
  const [status,setStatus] = useState('draft');
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [progress,setProgress] = useState('');
  const [error,setError] = useState('');
  const [savedPaths,setSavedPaths] = useState<Record<string,string>>({});

  useEffect(() => {
    let active=true;
    (async()=>{
      if(!sellerId){setLoading(false);return;}
      try {
        const [{data:profile,error:profileError},{data:kyc}] = await Promise.all([
          backend.from('users').select('country_id').eq('auth_user_id',sellerId).maybeSingle(),
          backend.from('seller_kyc').select('*').eq('seller_id',sellerId).maybeSingle()
        ]);
        if(profileError) throw profileError;
        const cid=profile?.country_id || '';
        if(cid){
          const {data:country,error:countryError}=await backend.from('Country').select('id,country_name').eq('id',cid).maybeSingle();
          if(countryError) throw countryError;
          if(active){setCountryId(cid);setCountryName(country?.country_name || '');}
          const {data:ids,error:idsError}=await backend.from('country_tax_identifiers').select('id,identifier_name,identifier_code,notes').eq('country_id',cid).eq('identifier_scope','business').order('identifier_name');
          if(idsError) throw idsError;
          if(active)setIdentifiers(ids || []);
        }
        if(active && kyc){
          setHasTax(Boolean(kyc.has_tax_registration));
          setIdentifierId(kyc.tax_identifier_id || '');
          setTaxNumber(kyc.tax_identifier_number || '');
          setAddressType(kyc.address_proof_type || '');
          setAccepted(Boolean(kyc.seller_policy_accepted));
          setStatus(kyc.kyc_status || 'draft');
          setSavedPaths({
            taxCertificate:kyc.tax_certificate_path || '',
            addressFront:kyc.address_proof_front_path || '',
            addressBack:kyc.address_proof_back_path || ''
          });
        }
      } catch(e) { if(active)setError((e as Error).message || 'Unable to load KYC details.'); }
      finally { if(active)setLoading(false); }
    })();
    return ()=>{active=false;};
  },[sellerId]);

  const stepIndex = useMemo(()=>({tax:0,address:1,review:2}[step]),[step]);
  const changeStep=(next:Step)=>{setError('');navigate('/seller/verify/'+next);};
  const validateFile=(file:File|null,label:string,required:boolean)=> {
    if(!file && required)return label+' is required.';
    if(file && !['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))return label+' must be a JPG, PNG, WEBP or PDF file.';
    if(file && file.size>MAX_SIZE)return label+' must be 10 MB or smaller.';
    return '';
  };
  const upload=async(key:string,file:File|null)=>{
    if(!file)return savedPaths[key] || null;
    const ext=file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g,'') || 'bin';
    const path=sellerId+'/'+key+'/'+crypto.randomUUID()+'.'+ext;
    const {error:uploadError}=await backend.storage.from('kyc-documents').upload(path,file,{upsert:false,contentType:file.type,cacheControl:'3600'});
    if(uploadError)throw uploadError;
    return path;
  };

  const submit=async()=>{
    setError('');
    if(!sellerId){setError('Please sign in again to submit verification.');return;}
    if(hasTax===null){setError('Please confirm whether your business has tax registration.');changeStep('tax');return;}
    if(hasTax && (!identifierId || !taxNumber.trim())){setError('Select your tax ID type and enter the tax ID number.');changeStep('tax');return;}
    const frontError=validateFile(addressFront,'Address proof front side',!savedPaths.addressFront);
    const backError=validateFile(addressBack,'Address proof back side',false);
    const taxError=hasTax?validateFile(taxCertificate,'Tax certificate',false):'';
    if(frontError || backError || taxError || !addressType){setError(frontError || backError || taxError || 'Select an address proof type.');changeStep('address');return;}
    if(!accepted){setError('You must accept the Seller Policies before submitting.');return;}
    setSaving(true);
    try{
      setProgress('Uploading documents…');
      const [taxPath,frontPath,backPath]=await Promise.all([
        hasTax?upload('tax-certificate',taxCertificate):Promise.resolve(null),
        upload('address-proof-front',addressFront),
        upload('address-proof-back',addressBack)
      ]);
      setProgress('Saving verification details…');
      const row={
        seller_id:sellerId,country_id:countryId || null,has_tax_registration:hasTax,
        tax_identifier_id:hasTax?identifierId:null,tax_identifier_number:hasTax?taxNumber.trim():null,
        tax_certificate_path:taxPath,address_proof_type:addressType,
        address_proof_front_path:frontPath,address_proof_back_path:backPath,
        seller_policy_accepted:true,seller_policy_accepted_at:new Date().toISOString(),
        kyc_status:'pending',submitted_at:new Date().toISOString(),updated_at:new Date().toISOString()
      };
      const {error:saveError}=await backend.from('seller_kyc').upsert(row,{onConflict:'seller_id'});
      if(saveError)throw saveError;
      setSavedPaths({taxCertificate:taxPath||'',addressFront:frontPath||'',addressBack:backPath||''});
      setStatus('pending');
      setProgress('');
    }catch(e){setError((e as Error).message || 'Submission failed. Please try again.');setProgress('');}
    finally{setSaving(false);}
  };

  const steps:[Step,string][]=[['tax','Tax details'],['address','Address proof'],['review','Review & submit']];
  if(loading)return <div className="min-h-[60vh] flex items-center justify-center text-slate-500"><Loader2 className="animate-spin mr-2"/>Loading verification…</div>;
  if(!sellerId)return <div className="rounded-2xl bg-white border p-8 text-center text-slate-600">Please sign in to continue KYC verification.</div>;

  return <div className="mx-auto max-w-3xl space-y-5">
    <div className="flex items-center gap-3"><div className="rounded-xl bg-violet-100 p-3 text-violet-700"><ShieldCheck size={24}/></div><div><p className="text-xs font-semibold uppercase tracking-wider text-violet-700">Seller verification</p><h1 className="text-2xl font-bold text-slate-900">Complete your KYC</h1><p className="text-sm text-slate-500">Submit your tax and address documents for review.</p></div></div>
    {status==='pending' && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Your documents have been submitted and are awaiting review.</div>}
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
      <div className="grid grid-cols-3 gap-2 mb-6">{steps.map(([id,label],i)=><button key={id} type="button" onClick={()=>changeStep(id)} className={'rounded-lg px-2 py-3 text-xs sm:text-sm font-semibold '+(i===stepIndex?'bg-violet-700 text-white':i<stepIndex?'bg-violet-50 text-violet-700':'bg-slate-100 text-slate-500')}><span className="block text-[10px] opacity-70 mb-1">STEP 0{i+1}</span>{label}</button>)}</div>
      {step==='tax' && <section className="space-y-5">
        <div><h2 className="text-lg font-bold text-slate-900">Tax registration</h2><p className="text-sm text-slate-500 mt-1">Country: {countryName || 'Not available from seller profile'}</p></div>
        <div><p className="text-sm font-semibold text-slate-800 mb-3">Does your business have a tax registration?</p><div className="grid grid-cols-2 gap-3">{[true,false].map(v=><button key={String(v)} type="button" onClick={()=>{setHasTax(v);if(!v){setIdentifierId('');setTaxNumber('');setTaxCertificate(null);}}} className={'rounded-xl border p-4 text-sm font-semibold '+(hasTax===v?'border-violet-600 bg-violet-50 text-violet-800':'border-slate-200 text-slate-700')}>{v?'Yes':'No'}</button>)}</div></div>
        {hasTax && <div className="space-y-4">
          <div><label className="block text-sm font-semibold text-slate-700 mb-1.5">Tax ID type</label><select value={identifierId} onChange={e=>setIdentifierId(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"><option value="">Select tax ID type</option>{identifiers.map(item=><option key={item.id} value={item.id}>{item.identifier_name}{item.identifier_code?' ('+item.identifier_code+')':''}</option>)}</select>{identifiers.length===0&&<p className="text-xs text-amber-700 mt-2">No business tax IDs are configured for this country yet.</p>}{identifiers.find(i=>i.id===identifierId)?.notes&&<p className="text-xs text-slate-500 mt-2">{identifiers.find(i=>i.id===identifierId)?.notes}</p>}</div>
          <div><label className="block text-sm font-semibold text-slate-700 mb-1.5">Tax ID number</label><input value={taxNumber} onChange={e=>setTaxNumber(e.target.value)} placeholder="Enter your tax ID number" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"/></div>
          <FilePicker title="Tax certificate" subtitle="Upload a supporting tax registration certificate (PDF or image, max 10 MB)." file={taxCertificate} onChange={setTaxCertificate} optional/>
        </div>}
      </section>}
      {step==='address' && <section className="space-y-5">
        <div><h2 className="text-lg font-bold text-slate-900">Address proof</h2><p className="text-sm text-slate-500 mt-1">Upload a document that verifies your registered or business address.</p></div>
        <div><label className="block text-sm font-semibold text-slate-700 mb-1.5">Address proof type</label><select value={addressType} onChange={e=>setAddressType(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"><option value="">Select document type</option><option>Utility bill</option><option>Bank statement</option><option>Government-issued address ID</option><option>Lease or rental agreement</option><option>Business registration document</option><option>Other official address document</option></select></div>
        <FilePicker title="Front side" subtitle="Required. JPG, PNG, WEBP or PDF — max 10 MB." file={addressFront} onChange={setAddressFront}/>
        <FilePicker title="Back side" subtitle="Optional. Upload if your document has a reverse side." file={addressBack} onChange={setAddressBack} optional/>
      </section>}
      {step==='review' && <section className="space-y-5">
        <div><h2 className="text-lg font-bold text-slate-900">Review and submit</h2><p className="text-sm text-slate-500 mt-1">Check your details before sending them for verification.</p></div>
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
          <div className="p-4 flex justify-between gap-4"><span className="text-sm text-slate-500">Tax registration</span><strong className="text-sm text-slate-800">{hasTax===null?'Not selected':hasTax?'Yes':'No'}</strong></div>
          {hasTax&&<><div className="p-4 flex justify-between gap-4"><span className="text-sm text-slate-500">Tax ID type</span><strong className="text-sm text-slate-800 text-right">{identifiers.find(i=>i.id===identifierId)?.identifier_name || 'Not selected'}</strong></div><div className="p-4 flex justify-between gap-4"><span className="text-sm text-slate-500">Tax ID number</span><strong className="text-sm text-slate-800">{taxNumber || 'Not entered'}</strong></div></>}
          <div className="p-4 flex justify-between gap-4"><span className="text-sm text-slate-500">Address proof</span><strong className="text-sm text-slate-800 text-right">{addressType || 'Not selected'}</strong></div>
          <div className="p-4 flex justify-between gap-4"><span className="text-sm text-slate-500">Front side</span><strong className="text-sm text-slate-800">{addressFront?.name || (savedPaths.addressFront?'Uploaded':'Missing')}</strong></div>
          <div className="p-4 flex justify-between gap-4"><span className="text-sm text-slate-500">Back side</span><strong className="text-sm text-slate-800">{addressBack?.name || (savedPaths.addressBack?'Uploaded':'Optional / not added')}</strong></div>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 cursor-pointer"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} className="mt-1 h-4 w-4 accent-violet-700"/><span className="text-sm text-slate-700">I have read and agree to the <Link to="/terms-and-conditions" target="_blank" className="font-semibold text-violet-700 underline">AGTRENZ Seller Policies</Link>. I confirm that the information and documents submitted are accurate.</span></label>
        {progress&&<div className="text-sm text-violet-700 flex items-center gap-2"><Loader2 size={16} className="animate-spin"/>{progress}</div>}
        {status==='pending'&&<div className="text-sm text-green-700 flex items-center gap-2"><CheckCircle2 size={16}/> Submission received.</div>}
      </section>}
      <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-5">
        <button type="button" disabled={stepIndex===0||saving} onClick={()=>changeStep(steps[stepIndex-1][0])} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40"><ArrowLeft size={16}/>Back</button>
        {step!=='review'?<button type="button" onClick={()=>{if(step==='tax'){if(hasTax===null){setError('Select Yes or No to continue.');return;}if(hasTax&&(!identifierId||!taxNumber.trim())){setError('Select a tax ID type and enter your tax ID number.');return;}}if(step==='address'){const e=validateFile(addressFront,'Address proof front side',!savedPaths.addressFront);if(e||!addressType){setError(e||'Select an address proof type.');return;}}setError('');changeStep(steps[stepIndex+1][0]);}} className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800">Continue<ArrowRight size={16}/></button>:<button type="button" disabled={saving||!accepted||status==='pending'} onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50">{saving?<Loader2 size={16} className="animate-spin"/>:<FileCheck2 size={16}/>} {saving?'Submitting…':status==='pending'?'Submitted':'Submit for verification'}</button>}
      </div>
    </div>
    <p className="text-xs text-slate-400 text-center">Your verification documents are stored privately and are only accessible to authorized users.</p>
  </div>;
}
