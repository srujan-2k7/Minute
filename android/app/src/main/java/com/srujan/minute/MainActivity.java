package com.srujan.minute;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
  private static final int FILE_CHOOSER_REQUEST=1001;
  private static final String APP_HOST="appassets.androidplatform.net";
  private WebView webView;
  private boolean darkMode=false;
  private boolean aodMode=false;
  private ValueCallback<Uri[]> filePathCallback;

  @Override protected void onCreate(Bundle savedInstanceState){
    super.onCreate(savedInstanceState);
    webView=new WebView(this);
    webView.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
    setContentView(webView);
    WebSettings s=webView.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setLoadWithOverviewMode(true); s.setUseWideViewPort(true);
    s.setCacheMode(WebSettings.LOAD_NO_CACHE);
    webView.clearCache(true);
    s.setBuiltInZoomControls(false); s.setDisplayZoomControls(false);
    webView.setWebViewClient(new WebViewClient(){
      @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
        return MainActivity.this.interceptAsset(request);
      }
      @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
        // WebView renderer died: recreate cleanly instead of crashing app.
        try{ view.destroy(); }catch(Exception ignored){}
        recreate();
        return true;
      }
    });
    webView.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
        if(filePathCallback!=null) filePathCallback.onReceiveValue(null);
        filePathCallback=callback;
        Intent intent=params.createIntent();
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
        try{ startActivityForResult(intent,FILE_CHOOSER_REQUEST); return true; }
        catch(Exception e){ filePathCallback=null; return false; }
      }
    });
    webView.addJavascriptInterface(new Object(){
      @JavascriptInterface public void setDarkMode(final boolean dark){ runOnUiThread(()->{ darkMode=dark; applySystemBars(); }); }
      @JavascriptInterface public void setAodMode(final boolean enabled){ runOnUiThread(()->{ aodMode=enabled; applySystemBars(); }); }
      @JavascriptInterface public void vibrate(final String patternCsv){
        try{
          Vibrator v=(Vibrator)getSystemService(VIBRATOR_SERVICE);
          if(v==null||!v.hasVibrator()) return;
          String[] parts=patternCsv.split(","); long[] pattern=new long[parts.length];
          for(int i=0;i<parts.length;i++) pattern[i]=Long.parseLong(parts[i].trim());
          // v1.0.3 subtle haptics: low amplitude, short pulses, only where JS asks.
          // JS pattern means [on, off, on, ...]; convert to waveform timings.
          if(pattern.length==1){
            long dur=Math.min(45,Math.max(8,pattern[0]));
            v.vibrate(VibrationEffect.createOneShot(dur,140));
          } else if(Build.VERSION.SDK_INT>=26){
            long[] timings=new long[pattern.length+1]; int[] amps=new int[pattern.length+1];
            timings[0]=0; amps[0]=0;
            for(int i=0;i<pattern.length;i++){
              boolean on=(i%2==0);
              timings[i+1]=on?Math.min(60,Math.max(10,pattern[i])):Math.max(25,pattern[i]);
              amps[i+1]=on?155:0;
            }
            v.vibrate(VibrationEffect.createWaveform(timings,amps,-1));
          } else {
            long[] timings=new long[pattern.length+1]; timings[0]=0;
            for(int i=0;i<pattern.length;i++) timings[i+1]=(i%2==0)?Math.min(60,Math.max(10,pattern[i])):pattern[i];
            v.vibrate(timings,-1);
          }
        }catch(Exception ignored){}
      }
      @JavascriptInterface public void requestNotificationPermission(){
        runOnUiThread(()->{ if(Build.VERSION.SDK_INT>=33) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},2001); });
      }
      @JavascriptInterface public String dndPermissionState(){ return DndHelper.granted(MainActivity.this)?"granted":"needed"; }
      @JavascriptInterface public void requestDndPermission(){
        runOnUiThread(()->{
          try{ startActivity(new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)); }
          catch(Exception e){ try{ startActivity(new Intent(Settings.ACTION_SETTINGS)); }catch(Exception ignored){} }
        });
      }
      @JavascriptInterface public boolean setDoNotDisturb(boolean enabled){ return DndHelper.setEnabled(MainActivity.this,enabled); }
      @JavascriptInterface public void scheduleSessionEnd(long endTimeMs,String taskTitle){
        AlarmManager am=(AlarmManager)getSystemService(ALARM_SERVICE);
        if(am==null) return;
        PendingIntent pi=alarmPendingIntent(taskTitle);
        try{
          if(Build.VERSION.SDK_INT>=31 && am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,endTimeMs,pi);
          else if(Build.VERSION.SDK_INT<31) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,endTimeMs,pi);
          else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,endTimeMs,pi);
        }catch(Exception e){ try{ am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,endTimeMs,pi); }catch(Exception ignored){} }
      }
      @JavascriptInterface public void cancelSessionEnd(){
        AlarmManager am=(AlarmManager)getSystemService(ALARM_SERVICE);
        if(am!=null) am.cancel(alarmPendingIntent(""));
      }
      @JavascriptInterface public void syncTimer(boolean active,String taskTitle,long endTimeMs,boolean paused){
        Intent svc=new Intent(MainActivity.this,TimerService.class);
        if(active){
          svc.putExtra("title",taskTitle); svc.putExtra("end",endTimeMs); svc.putExtra("paused",paused);
          try{ if(Build.VERSION.SDK_INT>=26) startForegroundService(svc); else startService(svc); }catch(Exception ignored){}
        } else {
          try{ stopService(svc); }catch(Exception ignored){}
        }
      }
      @JavascriptInterface public void setKeepScreenAwake(final boolean enabled){
        runOnUiThread(()->{
          if(enabled) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
          else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
      }
    },"MinuteAndroid");
    applySystemBars();
    webView.loadUrl("https://"+APP_HOST+"/assets/www/index.html");
  }
  private WebResourceResponse interceptAsset(WebResourceRequest request){
    Uri uri=request.getUrl();
    if(!APP_HOST.equals(uri.getHost())) return null;
    String path=uri.getPath();
    if(path==null||path.equals("/")||path.isEmpty()) path="/assets/www/index.html";
    String assetPath=path.startsWith("/assets/www/")?path.substring("/assets/".length()):"www"+path;
    try{
      InputStream stream=getAssets().open(assetPath);
      Map<String,String> headers=new HashMap<>();
      headers.put("Cache-Control","no-store, no-cache, must-revalidate");
      headers.put("Pragma","no-cache");
      return new WebResourceResponse(mimeType(assetPath),"UTF-8",200,"OK",headers,stream);
    }catch(IOException e){
      if(assetPath.endsWith(".js")||assetPath.endsWith(".css")){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,null);
      }
      // Unknown path (stale page): serve fresh index so app recovers
      // instead of blank screen, for navigation-like requests.
      try{
        InputStream stream=getAssets().open("www/index.html");
        Map<String,String> headers=new HashMap<>();
        headers.put("Cache-Control","no-store, no-cache, must-revalidate");
        return new WebResourceResponse("text/html","UTF-8",200,"OK",headers,stream);
      }catch(IOException e2){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,null);
      }
    }
  }
  private PendingIntent alarmPendingIntent(String title){
    Intent i=new Intent(this,AlarmReceiver.class); i.putExtra("title",title);
    return PendingIntent.getBroadcast(this,77,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  }
  private void applySystemBars(){
    Window w=getWindow();
    // v1.0.5 AOD: pure black bars + WebView/decor, bars hidden immersively
    // (swipe reveals them transiently, still black). Exit restores theme.
    int color=aodMode?Color.BLACK:(darkMode?Color.parseColor("#0B0B0A"):Color.parseColor("#F4F1E8"));
    w.setStatusBarColor(color); w.setNavigationBarColor(color);
    w.getDecorView().setBackgroundColor(color);
    if(webView!=null) webView.setBackgroundColor(color);
    boolean lightIcons=!aodMode&&!darkMode;
    if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.R){
      WindowInsetsController c=w.getInsetsController();
      if(c!=null){
        int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        c.setSystemBarsAppearance(lightIcons?mask:0,mask);
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if(aodMode) c.hide(WindowInsets.Type.statusBars()|WindowInsets.Type.navigationBars());
        else c.show(WindowInsets.Type.statusBars()|WindowInsets.Type.navigationBars());
      }
    } else {
      int flags=w.getDecorView().getSystemUiVisibility();
      int light=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
      int immersive=View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
      flags=lightIcons?(flags|light):(flags&~light);
      flags=aodMode?(flags|immersive):(flags&~immersive);
      w.getDecorView().setSystemUiVisibility(flags);
    }
  }
  private String mimeType(String path){
    String l=path.toLowerCase(Locale.ROOT);
    if(l.endsWith(".html")) return "text/html";
    if(l.endsWith(".css")) return "text/css";
    if(l.endsWith(".js")) return "application/javascript";
    if(l.endsWith(".json")) return "application/json";
    if(l.endsWith(".png")) return "image/png";
    if(l.endsWith(".jpg")||l.endsWith(".jpeg")) return "image/jpeg";
    if(l.endsWith(".svg")) return "image/svg+xml";
    if(l.endsWith(".woff2")) return "font/woff2";
    if(l.endsWith(".mp3")) return "audio/mpeg";
    return "application/octet-stream";
  }
  @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
    super.onActivityResult(requestCode,resultCode,data);
    if(requestCode==FILE_CHOOSER_REQUEST&&filePathCallback!=null){
      Uri[] results=null;
      if(resultCode==RESULT_OK&&data!=null){
        List<Uri> uris=new ArrayList<>();
        ClipData clip=data.getClipData();
        if(clip!=null){ for(int i=0;i<clip.getItemCount();i++){ Uri u=clip.getItemAt(i).getUri(); if(u!=null) uris.add(u); } }
        else if(data.getData()!=null) uris.add(data.getData());
        if(!uris.isEmpty()) results=uris.toArray(new Uri[0]);
      }
      filePathCallback.onReceiveValue(results); filePathCallback=null;
    }
  }
  @Override protected void onResume(){ super.onResume(); applySystemBars(); }
  @Override public void onWindowFocusChanged(boolean hasFocus){ super.onWindowFocusChanged(hasFocus); if(hasFocus) applySystemBars(); }
  @Override public void onBackPressed(){
    if(webView!=null&&webView.canGoBack()) webView.goBack(); else super.onBackPressed();
  }
  @Override protected void onSaveInstanceState(Bundle outState){
    super.onSaveInstanceState(outState); if(webView!=null) webView.saveState(outState);
  }
}
