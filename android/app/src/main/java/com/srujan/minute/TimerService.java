package com.srujan.minute;
import android.app.*;
import android.content.*;
import android.os.*;
public class TimerService extends Service {
  public static final String CHANNEL="minute_timer";
  @Override public IBinder onBind(Intent i){ return null; }
  @Override public int onStartCommand(Intent intent,int flags,int startId){
    String title=intent!=null?intent.getStringExtra("title"):"Focus session";
    long end=intent!=null?intent.getLongExtra("end",0):0;
    boolean paused=intent!=null&&intent.getBooleanExtra("paused",false);
    NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    if(Build.VERSION.SDK_INT>=26 && nm.getNotificationChannel(CHANNEL)==null){
      NotificationChannel ch=new NotificationChannel(CHANNEL,"Minute timer",NotificationManager.IMPORTANCE_LOW);
      ch.setDescription("Ongoing focus session timer"); ch.setSound(null,null); ch.enableVibration(false);
      nm.createNotificationChannel(ch);
    }
    Intent open=new Intent(this,MainActivity.class); open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent pi=PendingIntent.getActivity(this,10,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
    b.setSmallIcon(R.mipmap.ic_launcher).setContentTitle(title==null||title.isEmpty()?"Minute":title)
      .setContentText(paused?"Paused. DND stays on, calls come through.":"Focusing. DND on, calls come through.")
      .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(pi).setCategory(Notification.CATEGORY_STOPWATCH);
    if(!paused && end>System.currentTimeMillis()){
      b.setWhen(end).setShowWhen(true).setUsesChronometer(true);
      if(Build.VERSION.SDK_INT>=24) b.setChronometerCountDown(true);
    }
    try {
      if(Build.VERSION.SDK_INT>=34) startForeground(42,b.build(),android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
      else startForeground(42,b.build());
    } catch(Exception e){ stopSelf(); }
    return START_STICKY;
  }
}
