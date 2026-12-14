import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import type { User } from '../types';
import { supabase } from '../lib/supabaseClient';
import { fetchDatabaseUserRole, saveDatabaseUserProfile, type SignupProfile } from '../lib/userProfileService';
export interface AuthUser { username: string; userId: string; email?: string; attributes?: Record<string, any>; signInDetails?: { loginId?: string; authFlowType?: string }; }
type UserRole = User['role'];
type AuthResult = { success: boolean; role?: UserRole; error?: { message: string; code?: string } };
interface AuthContextType {
 user: User | null; currentAuthUser: AuthUser | null; authRole: UserRole | null; loading: boolean;
 signUp: (email:string,password:string,role:'user'|'seller',fullName:string,currency?:string,phoneNumber?:string,countryId?:string,businessTypeId?:string)=>Promise<AuthResult>;
 signIn:(email:string,password:string,expectedRole?:'user'|'seller')=>Promise<AuthResult>; signOut:()=>Promise<UserRole|null>; saveSignupProfile:(profile:SignupProfile)=>Promise<AuthResult>;
 resetPassword:(email:string,redirectPath?:string)=>Promise<AuthResult>; confirmPasswordReset:(email:string,code:string,newPassword:string)=>Promise<AuthResult>;
 verifyPasswordResetCode:(code:string)=>Promise<{success:boolean;email?:string;error?:{message:string;code?:string}}>;
 confirmSignUp:(email:string,code:string,password:string,fullName:string,role:'user'|'seller')=>Promise<AuthResult>;

}
const AuthContext=createContext<AuthContextType|undefined>(undefined);
const errorResult=(error:unknown)=>{const e=error as {message?:string;code?:string};return {success:false,error:{message:e?.message||'Authentication failed. Please try again.',code:e?.code}} as AuthResult;};
const toAuthUser=(u:SupabaseAuthUser):AuthUser=>({username:String(u.user_metadata?.full_name||u.email||u.id),userId:u.id,email:u.email||undefined,attributes:{email:u.email,email_verified:Boolean(u.email_confirmed_at),name:u.user_metadata?.full_name},signInDetails:{loginId:u.email||undefined,authFlowType:'PASSWORD'}});
const toAppUser=async(u:SupabaseAuthUser):Promise<User|null>=>{const r=await fetchDatabaseUserRole(u.id);if(!r)return null;return {id:u.id,userId:u.id,email:u.email||'',role:r==='buyer'?'user':r,full_name:typeof u.user_metadata?.full_name==='string'?u.user_metadata.full_name:undefined,created_at:u.created_at,is_verified:Boolean(u.email_confirmed_at)};};
export const AuthProvider:React.FC<{children:React.ReactNode}>=({children})=>{
 const [user,setUser]=useState<User|null>(null);const [currentAuthUser,setCurrentAuthUser]=useState<AuthUser|null>(null);const [authRole,setAuthRole]=useState<UserRole|null>(null);const [loading,setLoading]=useState(true);
 const publishUser=useCallback(async(u:SupabaseAuthUser|null)=>{if(!u||!u.email_confirmed_at){setUser(null);setCurrentAuthUser(null);setAuthRole(null);setLoading(false);return;}try{const app=await toAppUser(u);const {data}=await supabase.auth.getSession();if(data.session?.user.id!==u.id)return;if(!app){setUser(null);setCurrentAuthUser(null);setAuthRole(null);return;}setUser(app);setCurrentAuthUser(toAuthUser(u));setAuthRole(app.role);}catch(e){console.error('Unable to load Supabase account profile:',e);setUser(null);setCurrentAuthUser(null);setAuthRole(null);}finally{setLoading(false);}},[]);
 useEffect(()=>{void supabase.auth.getSession().then(({data})=>publishUser(data.session?.user||null));const {data:l}=supabase.auth.onAuthStateChange((_event,session)=>{window.setTimeout(()=>void publishUser(session?.user||null),0);});return()=>l.subscription.unsubscribe();},[publishUser]);
 const signUp:AuthContextType['signUp']=async(email,password,role,fullName)=>{try{const normalized=email.trim().toLowerCase();const {error}=await supabase.auth.signUp({email:normalized,password,options:{data:{full_name:fullName.trim(),signup_role:role,signup_completed:false}}});if(error)throw error;sessionStorage.setItem('agtrenz_pending_signup',JSON.stringify({email:normalized,fullName:fullName.trim(),role}));return {success:true};}catch(e){return errorResult(e);}};
 const signIn:AuthContextType['signIn']=async(email,password,expectedRole)=>{try{const {data,error}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});if(error)throw error;if(!data.user.email_confirmed_at){await supabase.auth.signOut();throw new Error('Verify your email address before signing in.');}const r=await fetchDatabaseUserRole(data.user.id);
if(!r){const signupRole=data.user.user_metadata?.signup_role;if(expectedRole==='seller'&&signupRole==='seller')return {success:false,error:{code:'PROFILE_INCOMPLETE',message:'Your email is verified. Finish your seller profile to continue.'}};if(expectedRole==='user'&&signupRole==='user')return {success:false,error:{code:'PROFILE_INCOMPLETE',message:'Your email is verified. Finish creating your buyer account to continue.'}};throw new Error('Your account setup is incomplete. Please contact support.');}
const appRole=r==='buyer'?'user':r;
if(expectedRole&&appRole!==expectedRole){await supabase.auth.signOut({scope:'local'});return {success:false,error:{code:'ROLE_MISMATCH',message:expectedRole==='seller'?'This is a buyer account. Sign in at agtrenz.com.':'This is a seller account. Sign in at sellers.agtrenz.com.'}};}
await publishUser(data.user);return {success:true,role:appRole};}catch(e){return errorResult(e);}};
 const signOut=async()=>{const old=authRole;const {error}=await supabase.auth.signOut({scope:'local'});if(error)throw error;return old;};
 const saveSignupProfile:AuthContextType['saveSignupProfile']=async(profile)=>{const {data:{user:u}}=await supabase.auth.getUser();if(!u?.email_confirmed_at)return {success:false,error:{message:'Verify your email before completing signup.'}};try{const r=await saveDatabaseUserProfile(u.id,profile);await publishUser(u);return {success:true,role:r==='buyer'?'user':r};}catch(e){return errorResult(e);}};
 const resetPassword:AuthContextType['resetPassword']=async(email,path='/new-password')=>{try{const redirectTo=typeof window!=='undefined'?new URL(path,window.location.origin).toString():undefined;const {error}=await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo});if(error)throw error;return {success:true};}catch(e){return errorResult(e);}};
 const confirmPasswordReset:AuthContextType['confirmPasswordReset']=async(email,code,newPassword)=>{try{const {error}=await supabase.auth.verifyOtp({email:email.trim().toLowerCase(),token:code,type:'recovery'});if(error)throw error;const {error:updateError}=await supabase.auth.updateUser({password:newPassword});if(updateError)throw updateError;return {success:true};}catch(e){return errorResult(e);}};
 const verifyPasswordResetCode:AuthContextType['verifyPasswordResetCode']=async()=>{const {data,error}=await supabase.auth.getUser();if(error)return errorResult(error);return data.user?.email?{success:true,email:data.user.email}:{success:false,error:{message:'Enter the email address used for password recovery.'}};};
 const confirmSignUp:AuthContextType['confirmSignUp']=async(email,code,_password,fullName,role)=>{try{const {data,error}=await supabase.auth.verifyOtp({email:email.trim().toLowerCase(),token:code,type:'signup'});if(error)throw error;if(!data.user)throw new Error('Email verified, but no session was created. Please sign in.');localStorage.setItem('agtrenz_pending_signup',JSON.stringify({email:email.trim().toLowerCase(),fullName,role}));return {success:true,role:role==='seller'?'seller':'user'};}catch(e){return errorResult(e);}};
 const value:AuthContextType={user,currentAuthUser,authRole,loading,signUp,signIn,signOut,saveSignupProfile,resetPassword,confirmPasswordReset,verifyPasswordResetCode,confirmSignUp};
 return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
export const completeEmailVerification=async(tokenHash:string)=>{const {data,error}=await supabase.auth.verifyOtp({token_hash:tokenHash,type:'email'});if(error)throw error;return data;};
export const useAuth=()=>{const c=useContext(AuthContext);if(!c)throw new Error('useAuth must be used within an AuthProvider');return c;};
