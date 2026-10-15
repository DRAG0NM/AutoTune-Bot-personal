#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../User/AutoTune.h"
uint32_t AT_Lock(void) { return 0; }
void AT_Unlock(uint32_t x) { (void)x; }
void AT_MotorsOff(void) {}
static void command(volatile AT_State *s, const char *text, const char *expected)
{
    char body[AT_FRAME_SIZE], reply[96];
    strcpy(body,text); AT_Command(s,AT_BLUETOOTH,body,reply,sizeof(reply));
    if (strcmp(reply,expected)) fprintf(stderr,"%s: got %s expected %s",text,reply,expected);
    assert(!strcmp(reply,expected));
}
static void baseline(volatile AT_State *s, unsigned updates)
{
    char arm[50];
    AT_Init(s); command(s,"cmd,Stop,1","OK,Stop\n");
    s->angle.Ki=0; s->speed.Kp=s->speed.Ki=s->speed.Kd=0;
    s->ready=1; s->uprightSamples=20; s->tick=s->sensorTick=100;
    snprintf(arm,sizeof(arm),"live,Arm,10000,%u",updates);
    command(s,arm,"OK,LiveArm\n"); command(s,"cmd,Start,1","OK,Start\n");
    s->tick=s->sensorTick=s->lastHeartbeat=4000;
}
int main(void)
{
    volatile AT_State s;
    AT_Init(&s); command(&s,"cmd,Stop,1","OK,Stop\n");
    s.angle.Ki=0; s.speed.Kp=s.speed.Ki=s.speed.Kd=0;
    s.ready=1; s.uprightSamples=20; s.tick=s.sensorTick=100;
    command(&s,"live,Arm,1000,0","OK,LiveArm\n");
    command(&s,"cmd,Start,1","OK,Start\n");
    command(&s,"slider,AngleKp,5.1","E,busy,AngleKp\n");
    s.sensorTick=s.lastHeartbeat=1099; AT_Tick(&s,1099); assert(s.running);
    s.sensorTick=s.lastHeartbeat=1100; AT_Tick(&s,1100);
    assert(!s.running && !s.leftPWM && !s.rightPWM && s.fault==7);
    command(&s,"cmd,Stop,1","OK,Stop\n"); assert(!s.liveArmed && !s.livePending);
    command(&s,"live,Arm,300001,3","E,range,LiveArm\n");
    command(&s,"live,Arm,10000,7","E,range,LiveArm\n");
    command(&s,"live,Arm,10000,1.5","E,range,LiveArm\n");
    s.speed.Kp=0.1f; command(&s,"live,Arm,10000,3","E,baseline,LiveArm\n");
    baseline(&s,2);
    command(&s,"live,Gain,1,AngleKi,0","E,parameter,LiveGain\n");
    command(&s,"live,Gain,1,AngleKp,5.3","E,range,LiveGain\n");
    command(&s,"live,Gain,2,AngleKp,5.1","E,sequence,LiveGain\n");
    command(&s,"live,Gain,1,AngleKp,5.2","E,step,LiveGain\n");
    s.tick=1000; command(&s,"live,Gain,1,AngleKp,5.1","E,settle,LiveGain\n"); s.tick=4000;
    s.measuredAngle=3; command(&s,"live,Gain,1,AngleKp,5.1","E,state,LiveGain\n"); s.measuredAngle=0;
    command(&s,"live,Gain,1,AngleKp,5.1","OK,LiveGain\n");
    assert(s.livePending && s.angle.Kp==5 && s.liveSequence==0);
    command(&s,"live,Gain,1,AngleKp,5.1","E,sequence,LiveGain\n");
    s.angle.Actual=s.angle.Actual1=0.1f; s.angle.ErrorInt=12;
    AT_LiveApply(&s); assert(!s.livePending && s.angle.Kp==5.1f && s.liveAppliedTick==4000 && s.liveSequence==1);
    assert(s.angle.Actual1==0.1f && s.angle.ErrorInt==12);
    command(&s,"live,Gain,1,AngleKp,5.1","E,sequence,LiveGain\n");
    s.tick=s.sensorTick=7500; command(&s,"live,Gain,2,AngleKd,4.9","OK,LiveGain\n");
    AT_LiveApply(&s); assert(s.angle.Kd==4.9f && s.liveUpdates==2);
    command(&s,"live,Gain,3,AngleKd,5","E,budget,LiveGain\n");
    command(&s,"cmd,Stop,1","OK,Stop\n");
    command(&s,"live,Gain,3,AngleKd,5","E,inactive,LiveGain\n");
    baseline(&s,1); command(&s,"live,Gain,1,AngleKp,5.1","OK,LiveGain\n");
    s.angle.Actual=0.1f; s.angle.Actual1=0.201f; s.measuredAngle=0.1f;
    AT_LiveApply(&s); assert(s.running && !s.livePending && s.angle.Kp==5);
    command(&s,"live,Gain,1,AngleKp,5.1","E,rejected,LiveGain\n");
    baseline(&s,1); command(&s,"live,Gain,1,AngleKp,5.1","OK,LiveGain\n");
    s.leftSpeed=1; AT_LiveApply(&s); assert(!s.running && !s.livePending && s.fault==AT_LIVE_GUARD);
    baseline(&s,1); s.liveStartTick=0xFFFFFF00u; s.liveDuration=1000;
    s.sensorTick=s.lastHeartbeat=0xFFFFFF00u+999u; AT_Tick(&s,0xFFFFFF00u+999u); assert(s.running);
    s.sensorTick=s.lastHeartbeat=0xFFFFFF00u+1000u; AT_Tick(&s,0xFFFFFF00u+1000u); assert(!s.running && s.fault==AT_LEASE);
    baseline(&s,1); s.measuredAngle=-15.1f; AT_LiveApply(&s); assert(!s.running && s.fault==AT_LIVE_GUARD);
    baseline(&s,1); s.rightSpeed=-1; AT_LiveApply(&s); assert(!s.running && s.fault==AT_LIVE_GUARD);
    baseline(&s,1); command(&s,"cmd,Stop,1","OK,Stop\n");
    s.ready=1; s.uprightSamples=20; s.tick=s.sensorTick=100;
    command(&s,"live,Arm,300000,3","OK,LiveArm\n");
    command(&s,"cmd,Start,1","OK,Start\n");
    command(&s,"live,Arm,300000,3","E,busy,LiveArm\n");
    s.sensorTick=s.lastHeartbeat=300099; AT_Tick(&s,300099); assert(s.running);
    s.sensorTick=s.lastHeartbeat=300100; AT_Tick(&s,300100); assert(!s.running && s.fault==AT_LEASE);
    puts("live lease and legacy-busy PASS");
    puts("live bounds, sequential queue/apply, no replay, preserved PID state, jump guard, wheel guard and uint32 wrap PASS");
}
