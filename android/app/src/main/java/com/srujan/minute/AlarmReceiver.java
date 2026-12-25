package com.srujan.minute;
import android.app.*;
import android.content.*;
import android.os.*;
public class AlarmReceiver extends BroadcastReceiver {
  public static final String CHANNEL="minute_done";
  @Override public void onReceive(Context c,Intent intent){
    DndHelper.setEnabled(c,false);
    try{ c.stopService(new Intent(c,TimerService.class)); }catch(Exception ignored){}
    NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
    if(Build.VERSION.SDK_INT>=26 && nm.getNotificationChannel(CHANNEL)==null){
      NotificationChannel ch=new NotificationChannel(CHANNEL,"Session complete",NotificationManager.IMPORTANCE_DEFAULT);
      ch.setDescription("Focus session finished"); nm.createNotificationChannel(ch);
    }
    String title=intent.getStringExtra("title");
    Intent open=new Intent(c,MainActivity.class); open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent pi=PendingIntent.getActivity(c,11,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c);
    b.setSmallIcon(R.mipmap.ic_launcher).setContentTitle("Minute complete")
      .setContentText((title==null||title.isEmpty()?"Session":title)+" done. Notifications back on.")
      .setAutoCancel(true).setContentIntent(pi).setCategory(Notification.CATEGORY_ALARM);
    try{ nm.notify(43,b.build()); }catch(Exception ignored){}
    try{
      Vibrator v=(Vibrator)c.getSystemService(Context.VIBRATOR_SERVICE);
      if(v!=null) v.vibrate(VibrationEffect.createWaveform(new long[]{0,40,60,40},-1));
    }catch(Exception ignored){}
  }
}
