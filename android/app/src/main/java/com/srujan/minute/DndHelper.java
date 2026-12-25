package com.srujan.minute;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Build;
import android.util.Log;
/**
 * Minute DND (v1.0.2 audit): enabled ONLY from explicit Start tap
 * (handleStartSession via JS bridge). Load/reload/tick/pause/background
 * never enable it. Media category included so music plays during DND.
 * Disable only restores if Minute itself enabled it (ownership guard),
 * so the user's own DND is never touched.
 */
public final class DndHelper {
  private static final String TAG="MinuteDND";
  private DndHelper() {}
  public static boolean granted(Context c) {
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    return nm!=null && nm.isNotificationPolicyAccessGranted();
  }
  public static boolean setEnabled(Context c, boolean enabled) {
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    if(nm==null || !nm.isNotificationPolicyAccessGranted()) { Log.w(TAG,"setEnabled("+enabled+") skipped: no policy access"); return false; }
    SharedPreferences p=c.getSharedPreferences("minute",Context.MODE_PRIVATE);
    try {
      if(enabled) {
        if(!p.getBoolean("dndSaved",false)) {
          SharedPreferences.Editor e=p.edit().putBoolean("dndSaved",true)
            .putInt("prevFilter",nm.getCurrentInterruptionFilter());
          if(Build.VERSION.SDK_INT>=28 && nm.getNotificationPolicy()!=null) {
            NotificationManager.Policy old=nm.getNotificationPolicy();
            e.putInt("prevCategories",old.priorityCategories)
             .putInt("prevCallSenders",old.priorityCallSenders)
             .putInt("prevMessageSenders",old.priorityMessageSenders)
             .putInt("prevSuppressed",old.suppressedVisualEffects);
          }
          AudioManager am0=(AudioManager)c.getSystemService(Context.AUDIO_SERVICE);
          if(am0!=null) e.putInt("prevMusicVol",am0.getStreamVolume(AudioManager.STREAM_MUSIC));
          e.apply();
        }
        int categories=NotificationManager.Policy.PRIORITY_CATEGORY_CALLS
          | NotificationManager.Policy.PRIORITY_CATEGORY_REPEAT_CALLERS
          | NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS
          | NotificationManager.Policy.PRIORITY_CATEGORY_MEDIA; // v1.0.2 music allowed
        NotificationManager.Policy policy=new NotificationManager.Policy(
          categories,
          NotificationManager.Policy.PRIORITY_SENDERS_ANY,
          NotificationManager.Policy.PRIORITY_SENDERS_STARRED,
          NotificationManager.Policy.SUPPRESSED_EFFECT_SCREEN_OFF
            | NotificationManager.Policy.SUPPRESSED_EFFECT_SCREEN_ON
            | NotificationManager.Policy.SUPPRESSED_EFFECT_FULL_SCREEN_INTENT
            | NotificationManager.Policy.SUPPRESSED_EFFECT_AMBIENT
            | NotificationManager.Policy.SUPPRESSED_EFFECT_LIGHTS
            | NotificationManager.Policy.SUPPRESSED_EFFECT_PEEK
            | NotificationManager.Policy.SUPPRESSED_EFFECT_STATUS_BAR
            | NotificationManager.Policy.SUPPRESSED_EFFECT_BADGE);
        nm.setNotificationPolicy(policy);
        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
        AudioManager am=(AudioManager)c.getSystemService(Context.AUDIO_SERVICE);
        if(am!=null && am.getStreamVolume(AudioManager.STREAM_MUSIC)==0){
          int prev=p.getInt("prevMusicVol",0);
          int target=prev>0?prev:Math.max(1,am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)/3);
          try{ am.setStreamVolume(AudioManager.STREAM_MUSIC,target,0); }catch(Exception ignored){}
        }
        p.edit().putBoolean("dndActive",true).apply();
        Log.i(TAG,"DND enabled by explicit session start (calls+alarms+media allowed)");
        return true;
      } else {
        if(!p.getBoolean("dndActive",false) || !p.getBoolean("dndSaved",false)) {
          Log.i(TAG,"DND disable skipped: Minute does not own current DND state");
          return false;
        }
        if(p.getBoolean("dndSaved",false)) {
          if(Build.VERSION.SDK_INT>=28 && p.contains("prevCategories")) {
            nm.setNotificationPolicy(new NotificationManager.Policy(
              p.getInt("prevCategories",0),p.getInt("prevCallSenders",0),
              p.getInt("prevMessageSenders",0),p.getInt("prevSuppressed",0)));
          }
          nm.setInterruptionFilter(p.getInt("prevFilter",NotificationManager.INTERRUPTION_FILTER_ALL));
          p.edit().remove("dndSaved").remove("prevMusicVol").putBoolean("dndActive",false).apply();
        }
        Log.i(TAG,"DND restored to pre-session state");
        return false;
      }
    } catch(Exception ex) { Log.w(TAG,"setEnabled("+enabled+") failed",ex); return false; }
  }
}
