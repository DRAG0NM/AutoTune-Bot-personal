#include "stm32f10x.h"
#include "Delay.h"
#include "OLED.h"
#include "LED.h"
#include "Timer.h"
#include "Key.h"
#include "MPU6050.h"
#include "Motor.h"
#include "Encoder.h"
#include "Serial.h"
#include "BlueSerial.h"
#include "PID.h"
#include "AutoTune.h"
#include "UartLink.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

static volatile AT_State State;
static AT_Frame Frames[2];
static char Pending[2][AT_FRAME_SIZE];
static volatile uint8_t PendingReady[2];
static volatile uint32_t Millis;
static volatile uint8_t TimingFault;
static int16_t AX, AY, AZ, GX, GZ;
static volatile int16_t GY;
static volatile float Angle;
static float LeftCalibration = 16.0f;
/* 平衡点标定：实测本车物理平衡点 A_bal = +1.4deg（两轮动态复测，六法收敛 +1.25~+1.83deg）。
     原值 0.5f 使"固件 0" 与 "物理平衡点" 相差约 1.4deg，等价于让倒立摆目标停在站不住的角度。
     新值 = -0.9 - 0.176 = -1.08f（第二轮：压掉烧录后实测残余 +0.176deg）。回滚：main.c.pre-bal1v4*.bak */
static float AngleCalibration = -1.08f;
static volatile uint8_t SensorOK;
static volatile uint8_t FilterReady;
static volatile uint8_t LinkError[2];
static volatile uint32_t MainHeartbeat;

void AT_RxError(uint8_t port)
{
    if (port < AT_WIRED || port > AT_BLUETOOTH) return;
    Frames[port - 1].active = 0;
    Frames[port - 1].length = 0;
    LinkError[port - 1] = 1;
}

uint32_t AT_Lock(void)
{
    uint32_t previous = __get_PRIMASK();
    __disable_irq();
    return previous;
}

void AT_Unlock(uint32_t previous)
{
    if (!previous) __enable_irq();
}

void AT_MotorsOff(void)
{
    Motor_SetPWM(1, 0);
    Motor_SetPWM(2, 0);
}

void AT_RxByte(uint8_t port, uint8_t byte)
{
    int result;
    if (port < AT_WIRED || port > AT_BLUETOOTH) return;
    result = AT_Byte(&Frames[port - 1], byte, Millis);
    if (result == 1 && !strcmp(Frames[port - 1].data, "cmd,Stop,1")) {
        /* Stop bypasses the command mailbox for immediate motor shutdown.
           Ownership and the acknowledgement are handled by the main loop. */
        AT_Stop(&State, AT_OK);
        memcpy(Pending[port - 1], Frames[port - 1].data, Frames[port - 1].length + 1);
        PendingReady[port - 1] = 1;
        return;
    }
    if (result == 1 && !PendingReady[port - 1]) {
        memcpy(Pending[port - 1], Frames[port - 1].data, Frames[port - 1].length + 1);
        PendingReady[port - 1] = 1;
    } else if (result == 1 && PendingReady[port - 1]) LinkError[port - 1] = 1;
}

static void reply(uint8_t port, const char *text)
{
    if (!UartLink_Send(port, text)) {
        uint32_t lock = AT_Lock();
        if (State.owner == port) AT_Stop(&State, AT_LINK);
        AT_Unlock(lock);
    }
}

static void processPort(uint8_t port)
{
    char body[AT_FRAME_SIZE], response[80];
    uint32_t lock = AT_Lock();
    if (!PendingReady[port - 1]) { AT_Unlock(lock); return; }
    memcpy(body, Pending[port - 1], sizeof(body));
    PendingReady[port - 1] = 0;
    AT_Unlock(lock);
    AT_Command(&State, port, body, response, sizeof(response));
    if (response[0]) reply(port, response);
}

static void sendTelemetry(void)
{
    static uint32_t lastSent;
    char line[96];
    float angle, target, out, spdL, spdR, integral;
    int16_t left, right;
    uint32_t tick, lock = AT_Lock();
    uint8_t owner, fault;
    if ((uint32_t)(State.tick - lastSent) < 100u) { AT_Unlock(lock); return; }
    lastSent = State.tick;
    angle = State.measuredAngle; target = State.angle.Target; out = State.angle.Out;
    spdL = State.leftSpeed; spdR = State.rightSpeed; integral = State.angle.ErrorInt;
    left = State.leftPWM; right = State.rightPWM;
    owner = State.owner; fault = State.fault; tick = State.sensorTick;
    AT_Unlock(lock);
    if (!owner) return;
    if (fault || !SensorOK || !FilterReady) {
        static uint8_t lastFault = 255;
        if (lastFault == fault) return;
        lastFault = fault;
        (void)snprintf(line, sizeof(line), "S,%lu,0,%u,%u,%d,%d,%u\n",
            (unsigned long)tick, owner, fault, left, right, SensorOK);
        reply(owner, line);
        return;
    }
    /* Stop producing trial samples after a device fault; the host detects the gap. */
    (void)snprintf(line, sizeof(line), "T,%lu,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f\n",
        (unsigned long)tick, (double)angle, (double)target, (double)out,
        (double)spdL, (double)spdR, (double)integral);
    reply(owner, line);
}

int main(void)
{
    uint8_t key;
    uint32_t displayTick = 0;
    AT_Init(&State);
    Motor_Init(); AT_MotorsOff();
    OLED_Init(); MPU6050_Init(); LED_Init(); Key_Init(); Encoder_Init();
    /* HC-04 must not receive data during its first 300 ms after power-up. */
    Delay_ms(350);
    BlueSerial_Init(); Serial_Init();
    Timer_Init();
    IWDG_WriteAccessCmd(IWDG_WriteAccess_Enable);
    IWDG_SetPrescaler(IWDG_Prescaler_32);
    IWDG_SetReload(625); /* About 500 ms at nominal 40 kHz LSI. */
    IWDG_ReloadCounter(); IWDG_Enable();

    while (1) {
        uint32_t lock;
        MainHeartbeat = Millis;
        IWDG_ReloadCounter();
        lock = AT_Lock();
        if (LinkError[0] || LinkError[1]) {
            if ((State.owner == AT_WIRED && LinkError[0]) ||
                (State.owner == AT_BLUETOOTH && LinkError[1])) AT_Stop(&State, AT_LINK);
            PendingReady[0] = PendingReady[1] = 0;
            Frames[0].active = Frames[1].active = 0;
            LinkError[0] = LinkError[1] = 0;
        }
        AT_Unlock(lock);
        processPort(AT_WIRED);
        processPort(AT_BLUETOOTH);
        key = Key_GetNum();
        if (key == 1) AT_Stop(&State, AT_KEY);
        if (TimingFault) AT_Stop(&State, AT_TIMING);
        if (Angle > 50 || Angle < -50) AT_Stop(&State, AT_TILT);
        sendTelemetry();
        if (State.running) LED_ON(); else LED_OFF();
        if ((uint32_t)(Millis - displayTick) < 200u) continue;
        displayTick = Millis;
        OLED_Clear();
        OLED_Printf(0, 0, OLED_6X8, "Angle P:%5.2f", (double)State.angle.Kp);
        OLED_Printf(0, 8, OLED_6X8, "I:%5.2f D:%5.2f", (double)State.angle.Ki, (double)State.angle.Kd);
        OLED_Printf(0, 16, OLED_6X8, "T:%+5.1f A:%+5.1f", (double)State.angle.Target, (double)Angle);
        OLED_Printf(0, 24, OLED_6X8, "Out:%+5.0f Run:%u", (double)State.angle.Out, State.running);
        OLED_Printf(0, 32, OLED_6X8, "BT:%u Fault:%u", State.owner, State.fault);
        OLED_Printf(0, 40, OLED_6X8, "GY:%d Offset:%2.0f", GY, (double)State.angle.OutOffset);
        OLED_Update();

    }
}

void TIM1_UP_IRQHandler(void)
{
    static uint8_t sensorDiv, speedDiv, encoderDiv;
    static uint32_t ticks;
    uint8_t sensorUpdated = 0;
    PID_t anglePid, speedPid, turnPid;
    int16_t left, right;
    float angleAcc, angleGyro, angle;
    if (TIM_GetITStatus(TIM1, TIM_IT_Update) != SET) return;
    TIM_ClearITPendingBit(TIM1, TIM_IT_Update);
    ++ticks;
    Millis = ticks;
    AT_Tick(&State, ticks);
    if (State.running && ((State.owner == AT_WIRED && LinkError[0]) ||
        (State.owner == AT_BLUETOOTH && LinkError[1]))) AT_Stop(&State, AT_LINK);
    if (State.running && (uint32_t)(ticks - MainHeartbeat) >= 100u) AT_Stop(&State, AT_LINK);
    if (Key_GetState() == 1) AT_Stop(&State, AT_KEY);
    Key_Tick();

    if (++sensorDiv >= 10) {
        sensorDiv = 0;
        sensorUpdated = 1;
        int16_t rawGy;
        if (!MPU6050_GetDataChecked(&AX, &AY, &AZ, &GX, &rawGy, &GZ)) {
            SensorOK = 0;
            AT_SensorSample(&State, 0, 0, ticks, 0);
            FilterReady = 0;
        } else {
            int32_t correctedGy = (int32_t)rawGy - (int16_t)LeftCalibration;
            SensorOK = 1;
            GY = correctedGy > 32767 ? 32767 : correctedGy < -32768 ? -32768 : (int16_t)correctedGy;
            angleAcc = -atan2((double)AX, (double)AZ) * 57.2957795 + AngleCalibration;
            angleGyro = Angle + GY * (2000.0f / 32768.0f) * 0.01f;
            angle = FilterReady ? 0.01f * angleAcc + 0.99f * angleGyro : angleAcc;
            FilterReady = 1; Angle = angle;
            AT_SensorSample(&State, angleAcc, angle, ticks, 1);
        }
    }

    if (++encoderDiv >= 50) {
        encoderDiv = 0;
        State.leftSpeed = Encoder_Get(1) / 44.0f / 0.05f / 9.27666f;
        State.rightSpeed = Encoder_Get(2) / 44.0f / 0.05f / 9.27666f;
    }

    if (State.running && sensorUpdated) {
        if (++speedDiv >= 5) {
            speedDiv = 0;
            speedPid = *(PID_t *)&State.speed;
            turnPid = *(PID_t *)&State.turn;
            speedPid.Actual = (State.leftSpeed + State.rightSpeed) / 2.0f;
            PID_Update(&speedPid);
            turnPid.Actual = State.leftSpeed - State.rightSpeed;
            PID_Update(&turnPid);
            *(PID_t *)&State.speed = speedPid;
            *(PID_t *)&State.turn = turnPid;
            State.angle.Target = speedPid.Out;
            State.differencePWM = (int16_t)turnPid.Out;
        }
        State.angle.Actual = Angle;
        AT_LiveApply(&State);
        if (State.running) {
        anglePid = *(PID_t *)&State.angle;
        anglePid.Actual = Angle;
        PID_Update(&anglePid);
        *(PID_t *)&State.angle = anglePid;
        left = (int16_t)(-anglePid.Out + State.differencePWM / 2);
        right = (int16_t)(-anglePid.Out - State.differencePWM / 2);
        if (left > 100) left = 100; else if (left < -100) left = -100;
        if (right > 100) right = 100; else if (right < -100) right = -100;
        State.leftPWM = left; State.rightPWM = right;
        Motor_SetPWM(1, (int8_t)left); Motor_SetPWM(2, (int8_t)right);
        }
    } else if (!State.running) {
        Motor_SetPWM(1, 0); Motor_SetPWM(2, 0);
        State.leftPWM = State.rightPWM = 0;
        speedDiv = 0;
    }
    if (TIM_GetITStatus(TIM1, TIM_IT_Update) == SET) {
        TimingFault = 1;
        AT_Stop(&State, AT_TIMING);
        TIM_ClearITPendingBit(TIM1, TIM_IT_Update);
    }
}
