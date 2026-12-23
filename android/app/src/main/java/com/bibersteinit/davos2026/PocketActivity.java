package com.bibersteinit.davos2026;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.*;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public final class PocketActivity extends Activity {
    private LinearLayout list;
    private int navy, muted, blue;
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        navy = getColor(R.color.ink); muted = getColor(R.color.quiet); blue = getColor(R.color.blue);
        ScrollView scroll = new ScrollView(this);
        scroll.setId(0x00da0001);
        scroll.setFillViewport(true);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            scroll.setOnApplyWindowInsetsListener((view, w) -> {
                android.graphics.Insets i = w.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(i.left, i.top, i.right, i.bottom);
                return w;
            });
        }
        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(18), dp(6), dp(18), dp(32));
        scroll.addView(list);
        setContentView(scroll);
        Button back = new Button(this, null, android.R.attr.borderlessButtonStyle);
        back.setText("‹  Davos 2026"); back.setAllCaps(false); back.setTextColor(blue);
        back.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        back.setTextSize(17); back.setMinHeight(dp(48)); back.setOnClickListener(v -> finish());
        list.addView(back);
        String section = getIntent().getStringExtra("section");
        if ("pack".equals(section)) packing();
        else if ("places".equals(section)) places();
        else if ("split".equals(section)) calculator();
        else if ("push".equals(section)) push();
        else privacy();
    }

    private <T extends View> T add(T item, int before) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1,-2);
        p.topMargin = dp(before);
        list.addView(item,p);
        return item;
    }

    private TextView text(String words, int size, int color, int space) {
        TextView view = new TextView(this);
        view.setText(words);
        view.setTextColor(color);
        view.setTextSize(size);
        view.setLineSpacing(dp(2),1f);
        if (size >= 18) view.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return add(view,space);
    }

    private void heading(String title, String description) {
        setTitle(title);
        text(title,29,navy,6);
        text(description,16,muted,7);
    }

    private static final String[] ITEMS = {"Ski und Stöcke","Skischuhe","Helm und Skibrille",
            "Handschuhe","Skijacke und Skihose","Thermowäsche","Mütze und Schal",
            "Sonnencreme","Ausweis und Karten","Ladekabel","Kulturbeutel","Kleider für den Abend","Badehosen"};

    private void packing() {
        heading("Meine Packliste", "Deine Häkchen bleiben auf diesem Handy. Die Packliste der Gruppe ist separat.");
        SharedPreferences prefs = getSharedPreferences("rucksack", MODE_PRIVATE);
        TextView done = text("",18,blue,18);
        ProgressBar progress = new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        progress.setMax(ITEMS.length); add(progress,5);
        Runnable refresh = () -> {
            int count=0;
            for (String item : ITEMS) if (prefs.getBoolean(item,false)) count++;
            done.setText(count == ITEMS.length ? "Alles eingepackt!" : count+" von "+ITEMS.length+" eingepackt");
            progress.setProgress(count);
        };
        for (int n=0; n<ITEMS.length; n++) {
            if (n==0 || n==3 || n==7) text(n==0 ? "Ausrüstung" : n==3 ? "Auf der Piste" : "Für die Reise",18,navy,17);
            String item=ITEMS[n];
            CheckBox c=new CheckBox(this);
            c.setText(item); c.setTextColor(navy); c.setTextSize(16); c.setMinHeight(dp(50));
            c.setPadding(dp(9),dp(6),dp(9),dp(6));
            c.setBackgroundResource(R.drawable.card);
            c.setChecked(prefs.getBoolean(item,false));
            c.setOnCheckedChangeListener((v,checked)->{
                prefs.edit().putBoolean(item,checked).apply();
                refresh.run();
            });
            add(c,5);
        }
        refresh.run();
    }

    private void places() {
        heading("Unterwegs in Davos", "Die Adressen sind offline verfügbar. Tippe auf ein Ziel für die Route in Google Maps.");
        text("Bahnhöfe",18,navy,18);
        destination("Davos Platz","Rhätische Bahn","46.791775,9.821014");
        destination("Davos Dorf","Rhätische Bahn","46.809555,9.841829");
        text("Talstationen",18,navy,18);
        destination("Jakobshornbahn","Brämabüelstrasse 11","46.791672,9.822188");
        destination("Schatzalpbahn","Promenade 63","46.797268,9.821270");
        destination("Parsennbahn","Promenade 157","46.808403,9.838383");
        text("Eishockey",18,navy,18);
        destination("Eisstadion Davos","Eisbahnstrasse 5","46.798397,9.825463");
    }

    private void destination(String place,String address,String point) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(dp(15),dp(12),dp(16),dp(12));
        row.setBackgroundResource(R.drawable.card); row.setFocusable(true);
        TextView title=new TextView(this); title.setText(place);
        title.setTextColor(navy); title.setTextSize(17);
        title.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        title.setCompoundDrawablesRelativeWithIntrinsicBounds(0,0,R.drawable.ic_places,0);
        TextView info=new TextView(this); info.setText(address); info.setTextColor(muted); info.setTextSize(15);
        row.addView(title); row.addView(info); add(row,7);
        row.setOnClickListener(v->visit("https://www.google.com/maps/dir/?api=1&destination="+Uri.encode(point)));
    }

    private void visit(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch(ActivityNotFoundException | SecurityException ex) {
            Toast.makeText(this,R.string.browser_missing,Toast.LENGTH_LONG).show();
        }
    }

    private void calculator() {
        heading("Kosten teilen", "Teile eine Rechnung in Schweizer Franken auf. Hier wird nichts in die Gruppenkasse eingetragen.");
        text("Rechnungsbetrag in CHF",18,navy,25);
        EditText amount = new EditText(this);
        amount.setId(0x00da0002);
        amount.setHint("0.00"); amount.setTextSize(25); amount.setTextColor(navy);
        amount.setContentDescription("Rechnungsbetrag in Schweizer Franken");
        amount.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        amount.setFilters(new InputFilter[]{new InputFilter.LengthFilter(11)});
        amount.setPadding(dp(16),dp(14),dp(16),dp(14)); amount.setBackgroundResource(R.drawable.card);
        add(amount,9);
        text("Anzahl Personen",18,navy,20);
        LinearLayout line = new LinearLayout(this); line.setGravity(Gravity.CENTER_VERTICAL); add(line,8);
        Button less=stepper("−","Eine Person weniger"), more=stepper("+","Eine Person mehr");
        TextView number=new TextView(this); number.setTextSize(26); number.setTextColor(navy);
        number.setGravity(Gravity.CENTER); number.setText("4");
        line.addView(less,new LinearLayout.LayoutParams(dp(76),dp(54)));
        line.addView(number,new LinearLayout.LayoutParams(0,-2,1f));
        line.addView(more,new LinearLayout.LayoutParams(dp(76),dp(54)));
        text("Euer Anteil",18,navy,28);
        TextView total=text("",23,getColor(R.color.paper),8);
        total.setBackgroundResource(R.drawable.primary); total.setPadding(dp(18),dp(19),dp(18),dp(19));
        total.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        text("Bleiben einzelne Rappen übrig, zahlen einige Personen je einen Rappen mehr.",15,muted,15);
        Runnable update=()->{
            int count=Integer.parseInt(number.getText().toString());
            less.setEnabled(count>1); more.setEnabled(count<99);
            String raw=amount.getText().toString();
            try { total.setText(new Split(raw.isEmpty()?"0":raw,count).detail()); }
            catch(IllegalArgumentException bad){total.setText("Bitte einen Betrag mit höchstens zwei Nachkommastellen eingeben.");}
        };
        less.setOnClickListener(v->{number.setText(String.valueOf(Integer.parseInt(number.getText().toString())-1)); update.run();});
        more.setOnClickListener(v->{number.setText(String.valueOf(Integer.parseInt(number.getText().toString())+1)); update.run();});
        amount.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){}
            public void afterTextChanged(Editable s){update.run();}
        });
        people=number;
        update.run();
    }

    private TextView people;
    @Override protected void onSaveInstanceState(Bundle state) {
        if (people != null) state.putString("people",people.getText().toString());
        super.onSaveInstanceState(state);
    }
    @Override protected void onRestoreInstanceState(Bundle state) {
        if (people != null) people.setText(state.getString("people","4"));
        super.onRestoreInstanceState(state);
    }

    private Button stepper(String label,String hint) {
        Button b=new Button(this); b.setText(label); b.setTextSize(24); b.setTextColor(blue);
        b.setBackgroundResource(R.drawable.card); b.setContentDescription(hint); return b;
    }

    private void push() {
        heading("Anmeldung und Push", "Packliste, Adressen und Rechner sind für alle da. Für die gemeinsamen Inhalte brauchst du das Passwort der Reisegruppe.");
        text("1    Anmelden",18,navy,23);
        text("Öffne die Reiseübersicht und melde dich auf biberstein-it.com an. Das Passwort erhältst du von der Reiseleitung.",16,muted,8);
        text("2    Dein Gerät auswählen",18,navy,23);
        text("Tippe in der Reisegruppe auf die Glocke, wähle deinen Namen und dann «Gerät einrichten». Hast du Push schon aktiviert, prüfe zuerst den Empfang.",16,muted,8);
        text("3    Mitteilungen testen",18,navy,23);
        text("Wähle «Push aktivieren», erlaube Mitteilungen und tippe auf «Test an dieses Gerät». Push läuft über deinen Browser. Falls der Schalter fehlt, öffne die Seite direkt in Chrome.",16,muted,8);
        text("Standort",18,navy,23);
        text("Deinen Standort teilst du nur auf Wunsch. Bei gesperrtem Bildschirm kann die Aktualisierung pausieren.",16,muted,8);
        Button browser=new Button(this); browser.setText("Davos im Browser öffnen"); browser.setAllCaps(false);
        browser.setTextColor(getColor(R.color.paper)); browser.setBackgroundResource(R.drawable.primary);
        browser.setOnClickListener(v->visit(Routes.ROOT)); add(browser,22);
    }

    private void privacy(){
        setTitle("Datenschutz");
        try(BufferedReader in = new BufferedReader(new InputStreamReader(getResources().openRawResource(R.raw.datenschutz), StandardCharsets.UTF_8))) {
            String s;
            while ((s=in.readLine())!=null) {
                if (s.isEmpty()) continue;
                boolean title = s.length()<55;
                text(s,title ? 19 : 16,title ? navy : muted,title ? 18 : 10).setTextIsSelectable(true);
            }
        } catch(java.io.IOException e){text("Die Erklärung konnte nicht geladen werden.",16,muted,8);}
        Button contact = new Button(this);
        contact.setText("Kontakt und Datenlöschung"); contact.setAllCaps(false);
        contact.setOnClickListener(v->visit("https://biberstein-it.com/kontakt.html")); add(contact,17);
    }
}
