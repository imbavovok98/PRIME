package app.primeteam.steps;

import android.app.job.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.health.connect.*;
import android.health.connect.datatypes.StepsRecord;
import android.os.OutcomeReceiver;
import java.time.*;

public class SyncJob extends JobService {
  static final String BG="android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND";
  private static final int ID=331;
  private volatile int run;
  private static SharedPreferences settings(Context c){return c.getSharedPreferences("settings",MODE_PRIVATE);}
  static boolean allowed(Context c){
    return c.checkSelfPermission(BG)==PackageManager.PERMISSION_GRANTED &&
      c.checkSelfPermission("android.permission.health.READ_STEPS")==PackageManager.PERMISSION_GRANTED;
  }
  static boolean schedule(Context c){
    if(!allowed(c)||settings(c).getString("pair","").isEmpty())return false;
    try{
      JobInfo job=new JobInfo.Builder(ID,new ComponentName(c,SyncJob.class))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
        .setPeriodic(30L*60*1000).build();
      if(c.getSystemService(JobScheduler.class).schedule(job)!=JobScheduler.RESULT_SUCCESS)return false;
      settings(c).edit().putBoolean("auto",true).apply();
      return true;
    }catch(Exception e){return false;}
  }
  static void stop(Context c){
    settings(c).edit().putBoolean("auto",false).apply();
    c.getSystemService(JobScheduler.class).cancel(ID);
  }
  @Override public boolean onStopJob(JobParameters p){run++;return false;}
  private void finish(int id,JobParameters p,String msg){
    if(run!=id)return;
    run++;
    settings(this).edit().putString("last",LocalDate.now()+" "+LocalTime.now().withNano(0)+" · "+msg).apply();
    jobFinished(p,false);
    if(msg.startsWith("Ключ недействителен"))stop(this);
  }
  @Override public boolean onStartJob(JobParameters p){
    SharedPreferences prefs=settings(this);
    String key=prefs.getString("pair","");
    if(!prefs.getBoolean("auto",false)||key.isEmpty()||!allowed(this))return false;
    final int id=++run;
    LocalDate date=LocalDate.now();
    try{
      TimeInstantRangeFilter period=new TimeInstantRangeFilter.Builder()
        .setStartTime(date.atStartOfDay(ZoneId.systemDefault()).toInstant()).setEndTime(Instant.now()).build();
      AggregateRecordsRequest<Long> request=new AggregateRecordsRequest.Builder<Long>(period)
        .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
      getSystemService(HealthConnectManager.class).aggregate(request,getMainExecutor(),
        new OutcomeReceiver<AggregateRecordsResponse<Long>,HealthConnectException>(){
          public void onError(HealthConnectException e){finish(id,p,"Ошибка чтения Health Connect");}
          public void onResult(AggregateRecordsResponse<Long> result){
            if(id!=run)return;
            Long n=result.get(StepsRecord.STEPS_COUNT_TOTAL);
            if(n==null){finish(id,p,"Нет шагов за сегодня");return;}
            new Thread(()->{
              if(id!=run)return;
              String msg=allowed(SyncJob.this)&&prefs.getBoolean("auto",false)&&key.equals(prefs.getString("pair",""))
                ? MainActivity.send(key,date,n):"Отключено";
              getMainExecutor().execute(()->finish(id,p,msg));
            }).start();
          }
        });
      return true;
    }catch(Exception e){
      prefs.edit().putString("last","Фоновое чтение недоступно").apply();
      return false;
    }
  }
}
