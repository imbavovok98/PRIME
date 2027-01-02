package app.primeteam.steps;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import android.health.connect.*;
import android.health.connect.datatypes.StepsRecord;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.*;

public class MainActivity extends Activity {
  private static final String READ="android.permission.health.READ_STEPS";
  private SharedPreferences prefs;
  private LinearLayout box;
  private EditText code;
  private TextView status,count,background;
  private boolean busy;
  private int generation;
  private final Handler timer=new Handler(Looper.getMainLooper());
  private final Runnable repeat=new Runnable(){public void run(){
    if(!busy && paired() && allowed()) read();
    timer.postDelayed(this,300000);
  }};
  private boolean paired(){return !prefs.getString("pair","").isEmpty();}
  private boolean allowed(){return checkSelfPermission(READ)==PackageManager.PERMISSION_GRANTED;}
  private TextView line(String s,int size,int color){
    TextView t=new TextView(this); t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setPadding(0,18,0,18);box.addView(t);return t;
  }
  private void button(String text,View.OnClickListener action){
    Button b=new Button(this);b.setText(text);b.setAllCaps(false);b.setOnClickListener(action);box.addView(b);
  }
  @Override public void onCreate(Bundle b){
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    prefs=getSharedPreferences("settings",MODE_PRIVATE);
    ScrollView sc=new ScrollView(this);box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
    sc.setBackgroundColor(0xff111416);sc.addView(box);setContentView(sc);
    box.setPadding(46,125,46,130);
    line("PRIME 3.3   /   ШАГИ",22,0xffd2f83f);
    line("Берём только сумму шагов за сегодня из Health Connect. После подключения отправляем дату и сумму в твой клуб PRIME при открытии и каждые 5 минут на экране. По твоему выбору Android также запускает фоновую передачу при наличии сети. Участники увидят итог. Код хранится на этом телефоне. Отключить публикацию и удалить итог можно в «Команда → Шаги».",15,0xffdce1df);
    if(Intent.ACTION_VIEW_PERMISSION_USAGE.equals(getIntent().getAction()))return;
    count=line("—",40,0xffffffff);
    status=line("В PRIME открой «Команда → Шаги» и скопируй ключ.",16,0xffd2f83f);
    code=new EditText(this);code.setHint("Ключ шагов");code.setSingleLine(true);
    code.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
    code.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);box.addView(code);
    code.setVisibility(paired()?View.GONE:View.VISIBLE);
    button("Подключить и передать шаги",v->{
      if(busy)return;
      if(!paired()){
        String key=code.getText().toString().trim();
        if(!key.matches("[a-f0-9]{72}")){status.setText("Скопируй весь ключ из PRIME.");return;}
        prefs.edit().putString("pair",key).apply();code.setText("");code.setVisibility(View.GONE);
      }
      if(allowed())read();else requestPermissions(new String[]{READ},1);
    });
    background=line("",15,0xffdce1df);
    button("Включить фоновую отправку",v->{
      if(!paired()||!allowed()){status.setText("Сначала подключи ключ и разреши чтение шагов.");return;}
      if(SyncJob.allowed(this)){enable();return;}
      try{
        getPackageManager().getPermissionInfo(SyncJob.BG,0);
        requestPermissions(new String[]{SyncJob.BG},2);
      }catch(Exception e){background.setText("Фоновое чтение недоступно. Обнови Health Connect или открывай модуль вручную.");}
    });
    button("Отключить фон",v->{SyncJob.stop(this);refresh();});
    button("Разрешения Health Connect",v->{
      try{startActivity(new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"));}
      catch(Exception e){status.setText("Открой Health Connect через настройки телефона.");}
    });
    button("Забыть ключ на телефоне",v->{
      SyncJob.stop(this);generation++;busy=false;prefs.edit().clear().apply();code.setVisibility(View.VISIBLE);
      count.setText("—");status.setText("Автоотправка остановлена. Отзови ключ в PRIME.");
    });
  }
  @Override public void onResume(){
    super.onResume();
    if(code==null)return;
    if(paired()&&!allowed())status.setText("Нужен доступ к шагам. Нажми «Подключить».");
    refresh();timer.post(repeat);
  }
  private void enable(){
    if(!SyncJob.schedule(this)){background.setText("Android не запланировал задачу. Проверь разрешения.");return;}
    refresh();
  }
  private void refresh(){
    if(background==null)return;
    String last=prefs.getString("last","");
    background.setText((!prefs.getBoolean("auto",false)?"Фон выключен":!SyncJob.allowed(this)?"Фон приостановлен. Проверь разрешения.":"Фон включён · ориентир 30 мин. Android может задерживать передачу.")+(last.isEmpty()?"":"\nПоследний запуск · "+last));
  }
  @Override public void onPause(){timer.removeCallbacks(repeat);super.onPause();}
  @Override public void onRequestPermissionsResult(int n,String[] p,int[] r){
    super.onRequestPermissionsResult(n,p,r);
    if(n==2){
      if(SyncJob.allowed(this)&&paired())enable();
      else background.setText("Фоновое чтение не разрешено. Можно передавать при открытии.");
      return;
    }
    if(!allowed())status.setText("Чтение шагов не разрешено.");
    else if(!busy&&paired())read();
  }
  private void read(){
    if(busy||!paired())return;
    busy=true;status.setText("Читаем шаги…");
    int id=generation;
    try{
      HealthConnectManager hc=getSystemService(HealthConnectManager.class);
      LocalDate today=LocalDate.now();
      TimeInstantRangeFilter range=new TimeInstantRangeFilter.Builder()
        .setStartTime(today.atStartOfDay(ZoneId.systemDefault()).toInstant()).setEndTime(Instant.now()).build();
      AggregateRecordsRequest<Long> request=new AggregateRecordsRequest.Builder<Long>(range)
        .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
      hc.aggregate(request,getMainExecutor(),new OutcomeReceiver<AggregateRecordsResponse<Long>,HealthConnectException>(){
        public void onError(HealthConnectException e){if(id==generation){busy=false;status.setText("Не удалось прочитать шаги. Проверь разрешения.");}}
        public void onResult(AggregateRecordsResponse<Long> result){
          if(id!=generation)return;
          Long n=result.get(StepsRecord.STEPS_COUNT_TOTAL);
          if(n==null){busy=false;count.setText("—");status.setText("Нет данных за сегодня. Проверь источник шагов в Health Connect.");return;}
          count.setText(n+" шагов");status.setText("Передаём…");
          String key=prefs.getString("pair","");
          new Thread(()->{
            String msg=send(key,today,n);
            runOnUiThread(()->{if(generation==id){busy=false;status.setText(msg);}});
          }).start();
        }
      });
    }catch(Exception e){busy=false;status.setText("Нужен доступный Health Connect на Android 14+.");}
  }
  static String send(String key,LocalDate date,long n){
    HttpURLConnection conn=null;
    try{
      conn=(HttpURLConnection)new URL("https://prime-team-training.lovable.app/api/prime-club/sync").openConnection();
      conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(10000);conn.setReadTimeout(10000);
      conn.setRequestMethod("POST");conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json");
      conn.setRequestProperty("Authorization",key);
      String body="{\"steps\":"+n+",\"date\":\""+date+"\"}";
      try(java.io.OutputStream out=conn.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}
      int statusCode=conn.getResponseCode();
      return statusCode==200&&String.valueOf(conn.getContentType()).contains("application/json")?"Передано в PRIME · "+LocalTime.now().withNano(0):
        statusCode==401?"Ключ недействителен. Забудь его и подключи новый.":"Не передано. Проверь связь и повтори.";
    }catch(Exception e){return "Нет связи с PRIME. Повтори отправку.";}
    finally{if(conn!=null)conn.disconnect();}
  }
}
